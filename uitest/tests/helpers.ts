import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const shots = process.env.UITEST_SHOTS

export type Section = 'today' | 'plan' | 'sport' | 'nutrition' | 'goals' | 'stats' | 'topics' | 'settings'

const BOTTOM_SECTIONS: Section[] = ['today', 'plan', 'sport', 'nutrition']

export function day(shift = 0): string {
  const d = new Date(Date.now() + (5 * 60 + shift * 24 * 60) * 60_000)
  return d.toISOString().slice(0, 10)
}

export async function save(request: APIRequestContext, kind: string, data: unknown, date?: string, at?: string): Promise<string> {
  const res = await request.post(`/api/v1/records/${kind}`, { data: { data, date, at } })
  expect(res.ok(), await res.text()).toBeTruthy()
  return (await res.json()).id
}

export async function freezeClock(page: Page, time: string, shift = 0): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day(shift)}T${time}:00+05:00`))
}

export const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768

export async function openSection(page: Page, section: Section): Promise<void> {
  if (!isPhone(page)) return page.getByTestId(`nav-${section}`).click()
  if (BOTTOM_SECTIONS.includes(section)) return page.getByTestId(`bottom-${section}`).click()
  await page.getByTestId('bottom-more').click()
  await page.getByTestId(`more-${section}`).click()
}

export async function startWorkout(page: Page): Promise<void> {
  await page.getByTestId(isPhone(page) ? 'workout-record' : 'workout-add').click()
  await expect(page.getByTestId('workout-editor')).toBeVisible()
}

export async function startMeal(page: Page): Promise<void> {
  await page.getByTestId(isPhone(page) ? 'meal-add-phone' : 'meal-add').click()
  await expect(page.getByTestId('meal-editor')).toBeVisible()
}

export async function startGoal(page: Page): Promise<void> {
  await page.getByTestId(isPhone(page) ? 'goal-add-fab' : 'goal-add').click()
  await expect(page.getByTestId('goal-editor')).toBeVisible()
}

export async function resetServer(request: APIRequestContext): Promise<void> {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
}

export async function chooseDay(page: Page, shift: number): Promise<void> {
  await expect(page.getByTestId('calendar-pane')).toBeVisible()
  if (isPhone(page)) {
    await page.getByTestId('calendar-picker').click()
    const pick = page.getByTestId(`pick-${day(shift)}`)
    if ((await pick.count()) === 0) await page.getByTestId('picker-next').click()
    return pick.click()
  }
  await expect(page.getByTestId('month-grid')).toBeVisible()
  const cell = page.getByTestId(`cell-${day(shift)}`)
  if ((await cell.count()) === 0) await page.getByTestId('calendar-next').click()
  await cell.click()
}

export async function openPlan(page: Page, tab: 'calendar' | 'tasks' = 'calendar'): Promise<void> {
  await openSection(page, 'plan')
  const control = page.getByTestId(`plan-tab-${tab}`)
  const already = page.getByTestId(tab === 'calendar' ? 'calendar-header' : 'tasks-pane')
  await expect(control.or(already).first()).toBeVisible()
  if ((await control.count()) > 0) await control.click()
  else if (tab === 'calendar' && (await page.getByTestId('tasks-pane').count()) > 0) await page.getByTestId('view-day').click()
}

const SHOT_MAX_HEIGHT = 3200

export async function shot(page: Page, name: string): Promise<void> {
  if (!shots) return
  const size = page.viewportSize()
  if (!size) return
  const content = await page.evaluate(() => document.documentElement.scrollHeight)
  const height = Math.min(SHOT_MAX_HEIGHT, Math.max(size.height, content))
  await page.setViewportSize({ width: size.width, height })
  await page.screenshot({ path: `${shots}/${name}-${size.width}.png`, animations: 'disabled' })
  await page.setViewportSize(size)
}

export async function noSideScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra).toBeLessThanOrEqual(0)
}

export async function pressBack(page: Page): Promise<boolean> {
  return page.evaluate(() => !window.dispatchEvent(new Event('app-back', { cancelable: true })))
}

export interface SeedTask {
  title: string
  shift?: number
  time?: string
  duration?: number
  effort?: number
  topicId?: string
  kind?: string
  params?: Record<string, unknown>
  description?: string
}

function minutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export async function seedTask(request: APIRequestContext, task: SeedTask): Promise<{ id: string }> {
  const res = await request.post('/api/v1/tasks', {
    data: {
      title: task.title,
      description: task.description ?? null,
      topic_id: task.topicId ?? null,
      recurrence_kind: task.kind ?? 'once',
      recurrence_params: task.params ?? null,
      start_date: day(task.shift ?? 0),
      start_time_minutes: task.time ? minutes(task.time) : null,
      estimated_duration_minutes: task.duration ?? null,
      effort_minutes: task.effort ?? null,
    },
  })
  expect(res.ok(), await res.text()).toBeTruthy()
  return res.json()
}

export async function seedTopic(request: APIRequestContext, name: string, parentId?: string, description?: string): Promise<{ id: string }> {
  const res = await request.post('/api/v1/topics', { data: { name, parent_id: parentId ?? null, description: description ?? null } })
  expect(res.ok(), await res.text()).toBeTruthy()
  return res.json()
}

interface ApiOccurrence {
  id: string
  date: string
  status: string
  progress_minutes: number
  task?: { title: string }
}

export async function occurrencesBetween(request: APIRequestContext, from: number, to: number): Promise<ApiOccurrence[]> {
  const res = await request.get(`/api/v1/occurrences?from=${day(from)}&to=${day(to)}`)
  expect(res.ok()).toBeTruthy()
  return res.json()
}

export async function occurrenceOf(request: APIRequestContext, title: string, from = -10, to = 10): Promise<ApiOccurrence> {
  const found = (await occurrencesBetween(request, from, to)).find((o) => o.task?.title === title)
  expect(found, `occurrence of ${title}`).toBeTruthy()
  return found!
}

export async function completeVia(request: APIRequestContext, id: string): Promise<void> {
  const res = await request.post(`/api/v1/occurrences/${id}/complete`)
  expect(res.ok(), await res.text()).toBeTruthy()
}

export async function taskCount(request: APIRequestContext): Promise<number> {
  const res = await request.get('/api/v1/tasks')
  return ((await res.json()) as unknown[]).length
}

export const LONG_TITLES = [
  'Подготовить отчёт для квартального совещания и отправить на согласование директору',
  'Позвонить в страховую компанию и уточнить условия продления полиса на следующий год',
  'Разобрать накопившиеся письма во входящих и ответить на срочные обращения клиентов',
  'Прочитать две главы книги по системному проектированию и записать выводы',
]

export const program = {
  title: 'Сплит на три дня',
  type: 'strength',
  active: true,
  schedule: { mode: 'cycle' },
  days: [
    { title: 'Грудь', groups: [{ name: 'Грудь', sets: 6, exercises: [] }, { name: 'Трицепс', sets: 4, exercises: [] }] },
    { title: 'Спина', groups: [{ name: 'Спина', sets: 7, exercises: [] }, { name: 'Бицепс', sets: 4, exercises: [] }] },
    { title: 'Ноги', groups: [{ name: 'Квадрицепс', sets: 6, exercises: [] }, { name: 'Икры', sets: 5, exercises: [] }] },
  ],
}

export const oatmeal = {
  title: 'Овсянка с ягодами',
  kind: 'breakfast',
  items: [
    { name: 'Овсянка', grams: 80, nutrients: { kcal: 300, protein: 10.5, fat: 5.5, carbs: 52, fiber: 8, magnesium: 110, iron: 3.4 } },
    { name: 'Черника', grams: 100, nutrients: { kcal: 57, protein: 0.7, fat: 0.3, carbs: 14, fiber: 2.4, vitamin_c: 9.7, flavonoids: 180 } },
  ],
}

export const pizza = {
  title: 'Пицца',
  kind: 'dinner',
  items: [{ name: 'Пицца с колбасой', grams: 400, nutrients: { kcal: 1080, protein: 44, fat: 44, carbs: 124, fiber: 8, salt: 6.1, saturated: 19, added_sugar: 12 } }],
}
