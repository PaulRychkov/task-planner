import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { applyDayChanges, counted, visibleTasks } from '../../desktop/frontend/src/data/dayChanges'
import type { Occurrence, Task } from '../../desktop/frontend/src/types'
import { day, freezeClock, noSideScroll, openPlan, openSection, resetServer, seedTask, shot } from './helpers'

const task = (over: Partial<Task>): Task =>
  ({
    id: 'rule',
    title: 'Разбор почты',
    source: null,
    external_id: null,
    recurrence_kind: 'daily',
    start_date: '2026-03-01',
    start_time_minutes: 540,
    all_day: false,
    is_active: true,
    progress: 'needs_action',
    ...over,
  }) as Task

const rule = task({})
const copy = task({ id: 'copy', source: 'day_change', external_id: 'rule:2026-03-02', recurrence_kind: 'once', start_date: '2026-03-02', start_time_minutes: 660 })

const occurrence = (id: string, of: Task, date: string, status: Occurrence['status'] = 'pending'): Occurrence => ({
  id,
  task_id: of.id,
  date,
  status,
  progress_minutes: 0,
  series_step: null,
  completed_at: null,
  rescheduled_to: null,
  task: of,
})

const skipped = occurrence('usual', rule, '2026-03-02', 'skipped')

test('a change for one day stands in place of the usual occurrence', () => {
  const [only, ...rest] = applyDayChanges([skipped, occurrence('changed', copy, '2026-03-02')], [rule, copy], '2026-03-02')
  expect(rest).toEqual([])
  expect(only.id).toBe('changed')
  expect(only.day_change).toEqual({ word: 'только сегодня', note: 'только сегодня, обычно 09:00' })
  const [later] = applyDayChanges([occurrence('changed', copy, '2026-03-02')], [rule, copy], '2026-03-01')
  expect(later.day_change?.note).toBe('только в этот день, обычно 09:00')
})

test('a day change moved to another date leaves a note on its own date, not a skip', () => {
  const near = applyDayChanges([skipped, occurrence('changed', copy, '2026-03-03')], [rule, copy], '2026-03-02')
  expect(near.map((o) => [o.id, o.moved_note])).toEqual([
    ['usual', 'перенесено на завтра'],
    ['changed', undefined],
  ])
  expect(near.filter(counted).map((o) => o.id)).toEqual(['changed'])
  const [far] = applyDayChanges([skipped], [rule, { ...copy, start_date: '2026-03-09' }], '2026-03-02')
  expect(far.moved_note).toBe('перенесено на 9 мар')
})

test('a usual skip stays a skip without a day change in force', () => {
  const pending = occurrence('usual', rule, '2026-03-02')
  expect(applyDayChanges([pending, occurrence('changed', copy, '2026-03-02')], [rule, copy], '2026-03-02')[0]).toBe(pending)
  expect(applyDayChanges([skipped], [rule], '2026-03-02')).toEqual([skipped])
  expect(applyDayChanges([skipped], [rule, { ...copy, progress: 'cancelled' }], '2026-03-02')).toEqual([skipped])
  expect(visibleTasks([rule, copy])).toEqual([rule])
})

async function changeToday(request: APIRequestContext) {
  const usual = await seedTask(request, { title: 'Разбор почты', kind: 'daily', time: '09:00', duration: 30 })
  await seedTask(request, { title: 'Выпить воду' })
  const listed = await request.get(`/api/v1/occurrences?from=${day()}&to=${day()}`)
  const today = ((await listed.json()) as Occurrence[]).find((o) => o.task_id === usual.id)!
  expect((await request.post(`/api/v1/occurrences/${today.id}/skip`)).ok()).toBeTruthy()
  const input = {
    title: 'Разбор почты',
    recurrence_kind: 'once',
    start_date: day(),
    start_time_minutes: 660,
    estimated_duration_minutes: 30,
    source: 'day_change',
    external_id: `${usual.id}:${day()}`,
  }
  const created = await request.post('/api/v1/tasks', { data: input })
  expect(created.ok(), await created.text()).toBeTruthy()
  return { id: ((await created.json()) as Task).id, input }
}

const named = (page: Page, testid: string) => page.getByTestId(testid).filter({ hasText: 'Разбор почты' })

test('today shows the changed task once with its usual time, and it is not a skip', async ({ page, request }) => {
  await resetServer(request)
  await freezeClock(page, '08:00')
  const changed = await changeToday(request)
  await page.goto('/')
  const entry = named(page, 'occurrence-row').or(named(page, 'today-now'))
  await expect(entry).toHaveCount(1)
  await expect(entry).toContainText('только сегодня, обычно 09:00')
  await expect(entry).toContainText('11:00')
  await expect(page.getByTestId('day-counter')).toHaveText('0 из 2')
  await expect(page.getByTestId('closed-toggle')).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'today-day-change')

  await openPlan(page, 'tasks')
  await expect(named(page, 'task-row')).toHaveCount(1)
  await openSection(page, 'stats')
  await expect(page.getByTestId('stats-skipped')).toHaveText('0')

  const moved = await request.put(`/api/v1/tasks/${changed.id}`, { data: { ...changed.input, start_date: day(1) } })
  expect(moved.ok(), await moved.text()).toBeTruthy()
  await page.goto('/')
  await openSection(page, 'today')
  await expect(page.getByTestId('day-counter')).toHaveText('0 из 1')
  await page.getByTestId('closed-toggle').locator('button').click()
  await expect(page.getByTestId('closed-toggle')).toContainText('Перенесено 1')
  await expect(named(page, 'occurrence-row')).toContainText('перенесено на завтра')
  await expect(named(page, 'occurrence-row')).not.toContainText('пропущено')
  await shot(page, 'today-day-moved')
  await openSection(page, 'stats')
  await expect(page.getByTestId('stats-skipped')).toHaveText('0')
})
