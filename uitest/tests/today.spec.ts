import { expect, test, type Page } from '@playwright/test'
import { LONG_TITLES, day, isPhone, noSideScroll, occurrenceOf, occurrencesBetween, openSection, program, save, seedTask, seedTopic, shot } from './helpers'

test.beforeEach(async ({ request, page }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await page.goto('/')
})

const row = (page: Page, title: string) => page.getByTestId('occurrence-row').filter({ hasText: title })

async function openRow(page: Page, title: string) {
  await row(page, title).locator('button').first().click()
  await expect(page.getByTestId('occurrence-sheet')).toBeVisible()
}

test('the day shows goals by time, events in time order and progress in the header', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  await seedTask(request, { title: 'Созвон с командой', time: '10:30', duration: 45, topicId: work.id })
  await seedTask(request, { title: 'Утренняя зарядка', time: '07:15', duration: 15 })
  await seedTask(request, { title: LONG_TITLES[0], effort: 90, topicId: work.id })
  await page.reload()
  await expect(page.getByTestId('today-screen')).toContainText('Выполнено 0 из 3')
  const timed = page.getByTestId('today-timed').getByTestId('occurrence-row')
  await expect(timed).toHaveCount(2)
  await expect(timed.first()).toContainText('07:15')
  await expect(timed.first()).toContainText('Утренняя зарядка')
  await expect(timed.nth(1)).toContainText('Созвон с командой')
  await expect(timed.nth(1)).toContainText('Работа')
  await expect(timed.nth(1)).toContainText('11:15')
  const goals = page.getByTestId('today-goals')
  await expect(goals).toContainText('Подготовить отчёт')
  await expect(goals.getByTestId('goal-progress')).toContainText('0 мин из 1 ч 30 мин')
  await expect(page.getByTestId('today-screen')).toContainText('на цели 0 мин из 1 ч 30 мин')
  await noSideScroll(page)
  await shot(page, 'today')
})

test('one tap on the circle completes a task and the progress follows', async ({ page, request }) => {
  await seedTask(request, { title: 'Выпить воду', time: '09:00' })
  await seedTask(request, { title: 'Написать план недели' })
  await page.reload()
  const done = row(page, 'Выпить воду').getByTestId('occurrence-done')
  await expect(done).toHaveAttribute('aria-pressed', 'false')
  await done.click()
  await expect(done).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('today-screen')).toContainText('Выполнено 1 из 2')
  expect((await occurrenceOf(request, 'Выпить воду')).status).toBe('completed')
})

test('skipping asks for confirmation and a refusal changes nothing', async ({ page, request }) => {
  await seedTask(request, { title: 'Пробежка в парке', time: '18:00' })
  await page.reload()
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-skip').click()
  await expect(page.getByTestId('skip-dialog')).toContainText('Пропуск нельзя отменить')
  await page.getByTestId('skip-cancel').click()
  expect((await occurrenceOf(request, 'Пробежка в парке')).status).toBe('pending')
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-skip').click()
  await page.getByTestId('skip-confirm').click()
  await expect(row(page, 'Пробежка в парке')).toContainText('Пропущено')
  expect((await occurrenceOf(request, 'Пробежка в парке')).status).toBe('skipped')
})

test('a task is postponed to tomorrow from its sheet', async ({ page, request }) => {
  await seedTask(request, { title: 'Оплатить интернет' })
  await page.reload()
  await openRow(page, 'Оплатить интернет')
  await page.getByTestId('sheet-postpone').click()
  await expect(row(page, 'Оплатить интернет')).toHaveCount(0)
  await expect.poll(async () => (await occurrencesBetween(request, 1, 1)).some((o) => o.task?.title === 'Оплатить интернет')).toBe(true)
  expect((await occurrencesBetween(request, 0, 0)).filter((o) => o.task?.title === 'Оплатить интернет' && o.status === 'pending')).toHaveLength(0)
})

test('minutes of work are added and removed in steps of twenty five', async ({ page, request }) => {
  await seedTask(request, { title: 'Учить английские слова', effort: 100 })
  await page.reload()
  await openRow(page, 'Учить английские слова')
  const progress = page.getByTestId('time-progress')
  await expect(progress).toContainText('Сделано 0 мин из 1 ч 40 мин')
  await page.getByTestId('progress-plus').click()
  await expect(progress).toContainText('Сделано 25 мин')
  await page.getByTestId('progress-plus').click()
  await expect(progress).toContainText('Сделано 50 мин')
  await page.getByTestId('progress-minus').click()
  await expect(progress).toContainText('Сделано 25 мин')
  expect((await occurrenceOf(request, 'Учить английские слова')).progress_minutes).toBe(25)
})

test('overdue tasks are listed apart and moved to today only after confirmation', async ({ page, request }) => {
  await seedTask(request, { title: 'Сдать декларацию', shift: -3 })
  await seedTask(request, { title: 'Записаться к врачу', shift: -1 })
  await seedTask(request, { title: 'Купить продукты' })
  await page.reload()
  const block = page.getByTestId('overdue-block')
  await expect(block).toContainText('Просрочено')
  await expect(block.getByTestId('occurrence-row')).toHaveCount(2)
  await expect(block).toContainText('Вчера')
  await shot(page, 'today-overdue')
  await page.getByTestId('overdue-move').click()
  const dialog = page.getByTestId('overdue-dialog')
  await expect(dialog).toContainText('Сдать декларацию')
  await expect(dialog).toContainText('на 3 дня')
  await expect(dialog).toContainText('Записаться к врачу')
  await expect(dialog).toContainText('на 1 день')
  await page.getByTestId('overdue-cancel').click()
  await expect(block.getByTestId('occurrence-row')).toHaveCount(2)
  await page.getByTestId('overdue-move').click()
  await page.getByTestId('overdue-confirm').click()
  await expect(block).toHaveCount(0)
  await expect(page.getByTestId('today-untimed').getByTestId('occurrence-row')).toHaveCount(3)
  await expect(page.getByTestId('toast')).toContainText('Перенесено')
})

test('only a one-off task becomes overdue, missed repeats of routines and spaced reviews do not', async ({ page, request }) => {
  await seedTask(request, { title: 'Сборы в зал', kind: 'daily', time: '06:40', duration: 30, shift: -20 })
  const english = await seedTopic(request, 'Английский')
  await seedTask(request, { title: 'Английский', kind: 'daily', effort: 60, shift: -20, topicId: english.id })
  await seedTask(request, { title: 'Повторить GOPATH', kind: 'spaced_repetition', params: { intervals: [0, 1, 3, 7] }, shift: -30 })
  await seedTask(request, { title: 'Сдать декларацию', shift: -2 })
  await page.reload()
  const block = page.getByTestId('overdue-block')
  await expect(block.getByTestId('occurrence-row')).toHaveCount(1)
  await expect(block).toContainText('Сдать декларацию')
  await expect(block).not.toContainText('Сборы в зал')
  await expect(block).not.toContainText('Повторить GOPATH')
  await expect(page.getByTestId('today-timed')).toContainText('Сборы в зал')
  await expect(page.getByTestId('today-goals')).toContainText('Английский')
  await expect(page.getByTestId('today-goals')).not.toContainText('Английский · ')
  await expect(page.getByTestId('today-screen')).toContainText('Выполнено 0 из 2')
  await shot(page, 'today-routines')
})

test('an empty day offers to add a task instead of showing a blank page', async ({ page }) => {
  await expect(page.getByTestId('today-empty')).toContainText('На сегодня ничего нет')
  await noSideScroll(page)
  await shot(page, 'today-empty')
})

test('a failed load is explained and retried, and nothing is shown as empty', async ({ page, request }) => {
  await seedTask(request, { title: 'Позвонить маме' })
  let fail = true
  await page.route('**/api/v1/occurrences**', (route) => (fail ? route.abort() : route.continue()))
  await page.reload()
  await expect(page.getByTestId('load-error')).toContainText('Не удалось загрузить')
  await expect(page.getByTestId('today-empty')).toHaveCount(0)
  await shot(page, 'today-error')
  fail = false
  await page.getByTestId('load-error').getByRole('button', { name: 'Повторить' }).click()
  await expect(row(page, 'Позвонить маме')).toBeVisible()
})

test('the next workout and the calories left are one row each', async ({ page, request }) => {
  await request.post('/api/v1/records/program', {
    data: { data: { title: 'Сплит', type: 'strength', active: true, schedule: { mode: 'cycle' }, days: [{ title: 'Грудь', groups: [{ name: 'Грудь', sets: 6, exercises: [] }] }] } },
  })
  await page.reload()
  const workout = page.getByTestId('today-workout')
  await expect(workout).toContainText('Грудь')
  await expect(workout.getByTestId('today-workout-record')).toBeVisible()
  await openSection(page, 'sport')
  await expect(page.getByTestId('sport-view')).toBeVisible()
})

test('the day is read in the local date, not shifted by the time zone', async ({ page }) => {
  const header = await page.getByRole('heading', { level: 1 }).innerText()
  const parts = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Qyzylorda', day: 'numeric', month: 'long' }).format(new Date())
  expect(header.toLowerCase()).toContain(parts.toLowerCase())
  expect(day()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test('on a wide desktop the health rows are a second column, on the phone they follow the tasks', async ({ page, request }) => {
  await save(request, 'program', program)
  await seedTask(request, { title: 'Созвон с командой', time: '10:30', duration: 45 })
  await page.reload()
  const tasks = await page.getByTestId('today-timed').boundingBox()
  const health = await page.getByTestId('health-rows').boundingBox()
  expect(tasks).not.toBeNull()
  expect(health).not.toBeNull()
  if (isPhone(page)) {
    expect(health!.y).toBeGreaterThan(tasks!.y + tasks!.height - 1)
    expect(Math.abs(health!.x - tasks!.x)).toBeLessThan(2)
  } else {
    expect(health!.x).toBeGreaterThan(tasks!.x + tasks!.width - 1)
  }
  await noSideScroll(page)
  await shot(page, 'today-health')
})

test('the weight is recorded from the day screen without leaving it', async ({ page }) => {
  await expect(page.getByTestId('today-body')).toContainText('Вес не записан')
  await page.getByTestId('today-body-measure').click()
  await page.getByTestId('measure-weight').fill('82,5')
  await page.getByTestId('measure-save').click()
  await expect(page.getByTestId('measure-sheet')).toHaveCount(0)
  await expect(page.getByTestId('today-body')).toContainText('Вес 82,5 кг')
  await expect(page.getByTestId('today-screen')).toBeVisible()
})

test('a meal is added from the day screen', async ({ page }) => {
  await page.getByTestId('today-meal-add').click()
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('meal-item-add').click()
  await editor.getByTestId('meal-item').getByPlaceholder('Продукт').fill('Яблоко')
  await editor.getByTestId('meal-item').getByLabel('ккал').fill('52')
  await editor.getByTestId('meal-save').click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByTestId('today-calories')).toContainText('52')
})

test('a task added on another device appears by itself', async ({ page, request }) => {
  await expect(page.getByTestId('today-screen')).toBeVisible()
  await seedTask(request, { title: 'Добавлено с телефона' })
  await expect(row(page, 'Добавлено с телефона')).toBeVisible({ timeout: 20_000 })
})

test('minutes done in pomodoros show on the goal row and in the header, a reached goal says so', async ({ page, request }) => {
  await seedTask(request, { title: 'Английский', kind: 'daily', effort: 60 })
  await seedTask(request, { title: 'Слепая печать', kind: 'daily', effort: 40 })
  const english = await occurrenceOf(request, 'Английский', 0, 0)
  const typing = await occurrenceOf(request, 'Слепая печать', 0, 0)
  expect((await request.post(`/api/v1/occurrences/${english.id}/progress`, { data: { minutes: 25 } })).ok()).toBeTruthy()
  expect((await request.post(`/api/v1/occurrences/${typing.id}/progress`, { data: { minutes: 50 } })).ok()).toBeTruthy()
  await page.reload()
  const goal = (title: string) => page.getByTestId('today-goals').getByTestId('occurrence-row').filter({ hasText: title })
  await expect(goal('Английский').getByTestId('goal-progress')).toContainText('25 мин из 1 ч · осталось 35 мин')
  await expect(goal('Английский').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
  await expect(goal('Слепая печать').getByTestId('goal-progress')).toContainText('цель выполнена')
  await expect(page.getByTestId('today-screen')).toContainText('на цели 1 ч 5 мин из 1 ч 40 мин')
  await shot(page, 'today-goals')
})

test('the header says what goes on now and what comes next, past events fade', async ({ page, request }) => {
  await seedTask(request, { title: 'Сборы в зал', kind: 'daily', time: '06:40', duration: 30 })
  await seedTask(request, { title: 'Работа', kind: 'daily', time: '10:00', duration: 540 })
  await seedTask(request, { title: 'Обед', kind: 'daily', time: '14:00', duration: 60 })
  await page.clock.setFixedTime(new Date(`${day()}T14:20:00+05:00`))
  await page.reload()
  await expect(page.getByTestId('today-now')).toHaveText('Сейчас: Обед до 15:00')
  const rows = page.getByTestId('today-timed').getByTestId('occurrence-row')
  await expect(rows.filter({ hasText: 'Обед' })).toContainText('Идёт, осталось 40 мин')
  await expect(rows.filter({ hasText: 'Работа' })).toContainText('Идёт, осталось 4 ч 40 мин')
  await expect(rows.filter({ hasText: 'Сборы в зал' }).getByTestId('schedule-time').locator('span').first()).toHaveClass(/text-muted/)
  await expect(rows.filter({ hasText: 'Обед' }).getByTestId('schedule-time').locator('span').first()).toHaveClass(/text-ink/)
  await shot(page, 'today-now')

  await page.clock.setFixedTime(new Date(`${day()}T08:00:00+05:00`))
  await page.reload()
  await expect(page.getByTestId('today-now')).toHaveText('Дальше: Работа в 10:00')
  await page.clock.setFixedTime(new Date(`${day()}T20:30:00+05:00`))
  await page.reload()
  await expect(page.getByTestId('today-now')).toHaveText('Распорядок на сегодня закончен')
})
