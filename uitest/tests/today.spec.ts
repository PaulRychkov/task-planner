import { expect, test, type Page } from '@playwright/test'
import { LONG_TITLES, day, freezeClock, isPhone, noSideScroll, occurrenceOf, occurrencesBetween, openSection, program, save, seedTask, seedTopic, shot } from './helpers'

test.beforeEach(async ({ request, page }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await freezeClock(page, '06:00')
  await page.goto('/')
})

const row = (page: Page, title: string) => page.getByTestId('occurrence-row').filter({ hasText: title })

const card = (page: Page, title: string) => page.getByTestId('today-now').filter({ has: page.getByTestId('now-title').filter({ hasText: title }) })

const entry = (page: Page, title: string) => row(page, title).or(card(page, title))

async function openRow(page: Page, title: string) {
  await entry(page, title).locator('[data-testid="now-open"], button:not([data-testid="occurrence-done"])').click()
  await expect(page.getByTestId(isPhone(page) ? 'occurrence-sheet' : 'task-panel')).toContainText(title)
}

const toggle = (page: Page) => page.getByTestId('closed-toggle')

async function unfold(page: Page) {
  const button = toggle(page).locator('button')
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
}

test('the day is split into what is next, timed, to-dos and goals, each thing once', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  await seedTask(request, { title: 'Созвон с командой', time: '10:30', duration: 45, topicId: work.id })
  await seedTask(request, { title: 'Утренняя зарядка', time: '07:15', duration: 15 })
  await seedTask(request, { title: LONG_TITLES[0], effort: 90, topicId: work.id })
  await seedTask(request, { title: 'Выпить воду' })
  await page.reload()
  const lead = page.getByTestId('today-now')
  await expect(lead).toContainText('Дальше · через 1 ч 15 мин')
  await expect(lead.getByTestId('now-title')).toHaveText('Утренняя зарядка')
  await expect(lead).toContainText('07:15–07:30')
  await expect(page.getByTestId('day-timed').getByTestId('occurrence-row')).toHaveCount(1)
  await expect(page.getByTestId('day-timed').getByTestId('occurrence-row')).toContainText('10:30')
  await expect(page.getByTestId('day-timed').getByTestId('occurrence-row')).toContainText('Работа')
  await expect(page.getByTestId('day-tasks').getByTestId('occurrence-row')).toContainText('Выпить воду')
  const goal = page.getByTestId('day-goals').getByTestId('occurrence-row')
  await expect(goal.getByTestId('goal-progress')).toContainText('0 / 90 мин')
  await expect(goal.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByTestId('goals-note')).toHaveText('осталось 1 ч 30 мин')
  await expect(page.getByTestId('day-counter')).toHaveText('0 из 4')
  await expect(page.getByTestId('day-list').getByTestId('occurrence-done')).toHaveCount(4)
  await expect(toggle(page)).toHaveCount(0)
  const heights = await page
    .getByTestId('day-list')
    .locator('[data-testid="day-timed"] [data-testid="occurrence-row"], [data-testid="day-tasks"] [data-testid="occurrence-row"]')
    .evaluateAll((list) => list.map((node) => Math.round(node.getBoundingClientRect().height)))
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
  await noSideScroll(page)
  await shot(page, 'today')
})

test('a long name goes on to a second line beside its minutes', async ({ page, request }) => {
  await seedTask(request, { title: LONG_TITLES[0], effort: 90 })
  await page.reload()
  const name = row(page, LONG_TITLES[0]).getByText(LONG_TITLES[0], { exact: true })
  const lines = await name.evaluate((node) => Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)))
  if (isPhone(page)) expect(lines).toBe(2)
  else expect(lines).toBeLessThanOrEqual(2)
  const text = (await name.boundingBox())!
  const value = (await row(page, LONG_TITLES[0]).getByTestId('goal-progress').boundingBox())!
  expect(value.x).toBeGreaterThanOrEqual(text.x + text.width - 0.5)
})

test('what is going on is a card with the time left and what follows, a missed time is red', async ({ page, request }) => {
  await seedTask(request, { title: 'Позвонить в банк', time: '09:00' })
  await seedTask(request, { title: 'Обед', time: '13:00', duration: 45 })
  await seedTask(request, { title: 'Зал', time: '18:30', duration: 60 })
  await freezeClock(page, '13:20')
  await page.reload()
  const lead = page.getByTestId('today-now')
  await expect(lead).toHaveAttribute('aria-current', 'time')
  await expect(lead).toContainText('Сейчас · до 13:45')
  await expect(lead).toContainText('осталось 25 мин')
  await expect(lead.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20')
  await expect(page.getByTestId('now-next')).toHaveText('Дальше: Зал в 18:30')
  const value = (title: string) => row(page, title).getByTestId('row-value')
  await expect(value('Позвонить в банк')).toHaveText('09:00')
  await expect(value('Позвонить в банк')).toHaveClass(/text-danger/)
  await expect(value('Позвонить в банк').getByRole('img', { name: 'время прошло' })).toBeVisible()
  await expect(value('Зал')).toHaveText('18:30')
  await expect(value('Зал')).toHaveClass(/text-ink2/)
  await expect(value('Зал').getByRole('img')).toHaveCount(0)
  await expect(row(page, 'Обед')).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'today-times')
})

test('one tap on the circle completes a to-do and a point in time, both fold under done', async ({ page, request }) => {
  await seedTask(request, { title: 'Выпить воду', time: '09:00' })
  await seedTask(request, { title: 'Написать план недели' })
  await seedTask(request, { title: 'Купить хлеб' })
  await page.reload()
  const done = row(page, 'Написать план недели').getByTestId('occurrence-done')
  await expect(done).toHaveAttribute('aria-pressed', 'false')
  await done.click()
  await expect(toggle(page)).toContainText('Сделано 1')
  await expect(row(page, 'Написать план недели')).toHaveCount(0)
  expect((await occurrenceOf(request, 'Написать план недели')).status).toBe('completed')
  await entry(page, 'Выпить воду').getByTestId('occurrence-done').click()
  await expect(toggle(page)).toContainText('Сделано 2')
  await expect(page.getByTestId('day-counter')).toHaveText('2 из 3')
  expect((await occurrenceOf(request, 'Выпить воду')).status).toBe('completed')
  await unfold(page)
  await expect(row(page, 'Выпить воду').getByTestId('occurrence-done')).toHaveAttribute('aria-pressed', 'true')
})

test('a block of the schedule is closed from its card and folds under done', async ({ page, request }) => {
  await seedTask(request, { title: 'Дорога из зала', time: '08:20', duration: 30 })
  await page.reload()
  await openRow(page, 'Дорога из зала')
  await expect(page.getByTestId('sheet-complete')).toHaveText('Состоялось')
  await page.getByTestId('sheet-complete').click()
  await expect(toggle(page)).toContainText('Сделано 1')
  await unfold(page)
  await expect(row(page, 'Дорога из зала').getByTestId('occurrence-done')).toHaveAttribute('aria-pressed', 'true')
  expect((await occurrenceOf(request, 'Дорога из зала')).status).toBe('completed')
})

test('skipping asks for confirmation and a refusal changes nothing', async ({ page, request }) => {
  await seedTask(request, { title: 'Пробежка в парке', time: '18:00' })
  await page.reload()
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-skip').click()
  await expect(page.getByTestId('skip-dialog')).toContainText('можно вернуть из карточки дела')
  await page.getByTestId('skip-cancel').click()
  expect((await occurrenceOf(request, 'Пробежка в парке')).status).toBe('pending')
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-skip').click()
  await page.getByTestId('skip-confirm').click()
  await unfold(page)
  await expect(row(page, 'Пробежка в парке')).toContainText('пропущено')
  expect((await occurrenceOf(request, 'Пробежка в парке')).status).toBe('skipped')
})

test('a second tap on the circle takes the mark back, a skipped one comes back from its card', async ({ page, request }) => {
  await seedTask(request, { title: 'Полить цветы' })
  await seedTask(request, { title: 'Пробежка в парке', time: '18:00' })
  await page.reload()
  const done = row(page, 'Полить цветы').getByTestId('occurrence-done')
  await done.click()
  await unfold(page)
  await expect(done).toHaveAttribute('aria-pressed', 'true')
  await done.click()
  await expect(done).toHaveAttribute('aria-pressed', 'false')
  await expect(toggle(page)).toHaveCount(0)
  expect((await occurrenceOf(request, 'Полить цветы')).status).toBe('pending')
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-skip').click()
  await page.getByTestId('skip-confirm').click()
  await unfold(page)
  await expect(row(page, 'Пробежка в парке')).toContainText('пропущено')
  await openRow(page, 'Пробежка в парке')
  await page.getByTestId('sheet-reopen').click()
  await expect(card(page, 'Пробежка в парке')).toBeVisible()
  await expect(row(page, 'Пробежка в парке')).toHaveCount(0)
  expect((await occurrenceOf(request, 'Пробежка в парке')).status).toBe('pending')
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

test('overdue tasks head the list in red and move to today only after confirmation', async ({ page, request }) => {
  await seedTask(request, { title: 'Сдать декларацию', shift: -3 })
  await seedTask(request, { title: 'Записаться к врачу', shift: -1 })
  await seedTask(request, { title: 'Купить продукты' })
  await page.reload()
  const rows = page.getByTestId('day-list').getByTestId('occurrence-row')
  await expect(rows).toHaveCount(3)
  await expect(page.getByTestId('day-tasks').getByTestId('overdue-move')).toBeVisible()
  await expect(rows.nth(0)).toContainText('Сдать декларацию')
  await expect(rows.nth(1).getByTestId('row-value')).toHaveText('Вчера')
  await expect(rows.nth(1).getByTestId('row-value')).toHaveClass(/text-danger/)
  await expect(page.getByTestId('overdue-move')).toContainText('Перенести 2')
  await shot(page, 'today-overdue')
  await page.getByTestId('overdue-move').click()
  const dialog = page.getByTestId('overdue-dialog')
  await expect(dialog).toContainText('Сдать декларацию')
  await expect(dialog).toContainText('на 3 дня')
  await expect(dialog).toContainText('Записаться к врачу')
  await expect(dialog).toContainText('на 1 день')
  await page.getByTestId('overdue-cancel').click()
  await expect(page.getByTestId('overdue-move')).toBeVisible()
  await page.getByTestId('overdue-move').click()
  await page.getByTestId('overdue-confirm').click()
  await expect(page.getByTestId('overdue-move')).toHaveCount(0)
  await expect(rows).toHaveCount(3)
  await expect(page.getByTestId('day-list').getByTestId('row-value')).toHaveCount(0)
  await expect(page.getByTestId('toast')).toContainText('Перенесено')
})

test('only a one-off task becomes overdue, missed repeats of routines and spaced reviews do not', async ({ page, request }) => {
  await seedTask(request, { title: 'Сборы в зал', kind: 'daily', time: '06:40', duration: 30, shift: -20 })
  const english = await seedTopic(request, 'Английский')
  await seedTask(request, { title: 'Английский', kind: 'daily', effort: 60, shift: -20, topicId: english.id })
  await seedTask(request, { title: 'Повторить GOPATH', kind: 'spaced_repetition', params: { intervals: [0, 1, 3, 7] }, shift: -30 })
  await seedTask(request, { title: 'Сдать декларацию', shift: -2 })
  await page.reload()
  await expect(page.getByTestId('overdue-move')).toContainText('Перенести 1')
  await expect(card(page, 'Сборы в зал')).toBeVisible()
  await expect(page.getByTestId('day-list').getByTestId('occurrence-row')).toHaveCount(2)
  await expect(page.getByTestId('day-list').locator('.text-danger')).toHaveCount(1)
  await expect(row(page, 'Сдать декларацию').locator('.text-danger')).toHaveCount(1)
  await expect(row(page, 'Повторить GOPATH')).toHaveCount(0)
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

test('health, food and weight stay on their own tabs', async ({ page, request }) => {
  await save(request, 'program', program)
  await seedTask(request, { title: 'Созвон с командой', time: '10:30', duration: 45 })
  await page.reload()
  await expect(page.getByTestId('day-list')).toBeVisible()
  for (const id of ['health-rows', 'today-workout', 'today-calories', 'today-body']) await expect(page.getByTestId(id)).toHaveCount(0)
})

test('the workout planned for today is recorded from the card of its row', async ({ page, request }) => {
  await save(request, 'program', program)
  await seedTask(request, { title: 'Тренировка: грудь', time: '18:00', duration: 60 })
  await seedTask(request, { title: 'Созвон с командой', time: '10:30', duration: 45 })
  await page.reload()
  await openRow(page, 'Созвон с командой')
  await expect(page.getByTestId('sheet-record-workout')).toHaveCount(0)
  if (isPhone(page)) await page.getByTestId('occurrence-sheet').getByRole('button', { name: 'Закрыть' }).click()
  await openRow(page, 'Тренировка: грудь')
  await page.getByTestId('sheet-record-workout').click()
  await expect(page.getByTestId('workout-editor')).toBeVisible()
})

test('the day is read in the local date, not shifted by the time zone', async ({ page }) => {
  const header = await page.getByRole('heading', { level: 1 }).innerText()
  const parts = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Qyzylorda', day: 'numeric', month: 'long' }).format(new Date())
  expect(header.toLowerCase()).toContain(parts.toLowerCase())
  expect(day()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test('a task added on another device appears by itself', async ({ page, request }) => {
  await expect(page.getByTestId('today-screen')).toBeVisible()
  await seedTask(request, { title: 'Добавлено с телефона' })
  await expect(row(page, 'Добавлено с телефона')).toBeVisible({ timeout: 20_000 })
})

test('minutes done in pomodoros show on the goal row, a reached goal folds under done', async ({ page, request }) => {
  await seedTask(request, { title: 'Английский', kind: 'daily', effort: 60 })
  await seedTask(request, { title: 'Слепая печать', kind: 'daily', effort: 40 })
  const english = await occurrenceOf(request, 'Английский', 0, 0)
  const typing = await occurrenceOf(request, 'Слепая печать', 0, 0)
  expect((await request.post(`/api/v1/occurrences/${english.id}/progress`, { data: { minutes: 25 } })).ok()).toBeTruthy()
  expect((await request.post(`/api/v1/occurrences/${typing.id}/progress`, { data: { minutes: 50 } })).ok()).toBeTruthy()
  await page.reload()
  await expect(row(page, 'Английский').getByTestId('goal-progress')).toContainText('25 / 60 мин')
  await expect(row(page, 'Английский').getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
  await expect(toggle(page)).toContainText('Сделано 1')
  await unfold(page)
  await expect(row(page, 'Слепая печать').getByTestId('goal-progress')).toContainText('50 / 40 мин')
  await shot(page, 'today-goals')
})

test('only the block going on is marked, the past folds away without counting as done', async ({ page, request }) => {
  await seedTask(request, { title: 'Сборы в зал', kind: 'daily', time: '06:40', duration: 30 })
  await seedTask(request, { title: 'Зал', kind: 'daily', time: '07:10', duration: 70 })
  await seedTask(request, { title: 'Работа', kind: 'daily', time: '10:00', duration: 540 })
  await seedTask(request, { title: 'Обед', kind: 'daily', time: '14:00', duration: 60 })
  await freezeClock(page, '14:20')
  await page.reload()
  const current = page.locator('[data-testid="today-now"][aria-current="time"] [data-testid="now-title"]')
  await expect(current).toHaveText('Обед')
  await expect(toggle(page)).toContainText('Прошло 2')
  await expect(toggle(page)).not.toContainText('Сделано')
  await expect(page.getByTestId('occurrence-row')).toHaveCount(1)
  await expect(row(page, 'Работа').getByTestId('row-value')).toHaveText('идёт до 19:00')
  await shot(page, 'today-now')
  await unfold(page)
  await expect(page.getByTestId('occurrence-row')).toHaveCount(3)
  await row(page, 'Сборы в зал').getByTestId('occurrence-done').click()
  await expect(toggle(page)).toContainText('Сделано 1 · прошло 1')

  await freezeClock(page, '08:00')
  await page.reload()
  await expect(current).toHaveText('Зал')
  await expect(toggle(page)).toContainText('Сделано 1')
  await freezeClock(page, '20:30')
  await page.reload()
  await expect(toggle(page)).toContainText('Сделано 1 · прошло 3')
  await expect(page.getByTestId('today-now')).toHaveCount(0)
})

test('on a wide screen the card of the picked task and the day ribbon stand beside the list', async ({ page, request }) => {
  test.skip(isPhone(page), 'wide screen only')
  await seedTask(request, { title: 'Обед', time: '13:00', duration: 45 })
  await seedTask(request, { title: 'Зал', time: '18:30', duration: 60 })
  await seedTask(request, { title: 'Купить хлеб' })
  await freezeClock(page, '13:20')
  await page.reload()
  const panel = page.getByTestId('task-panel')
  await expect(panel).toContainText('Обед')
  const ribbon = page.getByTestId('day-ribbon')
  await expect(ribbon.getByTestId('ribbon-item')).toHaveCount(2)
  await expect(ribbon.getByTestId('ribbon-now')).toContainText('13:20')
  await openRow(page, 'Купить хлеб')
  await expect(panel).toContainText('Купить хлеб')
  await expect(page.getByTestId('occurrence-sheet')).toHaveCount(0)
  await ribbon.getByTestId('ribbon-item').filter({ hasText: 'Зал' }).click()
  await expect(panel).toContainText('18:30–19:30')
  const list = (await page.getByTestId('day-list').boundingBox())!
  expect((await panel.boundingBox())!.x).toBeGreaterThan(list.x + list.width)
  await noSideScroll(page)
  await shot(page, 'today-wide')
})

test('adding a task is one button: in the header on desktop, a bar above the tabs on the phone that covers no row', async ({ page, request }) => {
  for (let n = 1; n <= 14; n++) await seedTask(request, { title: `Дело номер ${n}` })
  await page.reload()
  await expect(page.getByTestId('day-list').getByTestId('occurrence-row')).toHaveCount(14)
  await expect(page.getByTestId('task-add')).toHaveCount(1)
  const add = (await page.getByTestId('task-add').boundingBox())!
  if (isPhone(page)) {
    const bar = (await page.getByTestId('bottom-today').boundingBox())!
    expect(add.y + add.height).toBeLessThanOrEqual(bar.y)
    expect(add.width).toBeGreaterThan(page.viewportSize()!.width - 48)
    expect(add.height).toBeGreaterThanOrEqual(44)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const last = (await page.getByTestId('occurrence-row').last().boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual((await page.getByTestId('task-add').boundingBox())!.y)
  } else {
    expect(add.y).toBeLessThan(80)
  }
  await page.getByTestId('task-add').click()
  await expect(page.getByTestId('task-editor')).toBeVisible()
})

test('the add button looks and stands the same on every screen', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only')
  const cases = [
    { open: 'bottom-today', id: 'task-add', label: 'Добавить задачу' },
    { open: 'bottom-plan', id: 'task-add', label: 'Добавить задачу' },
    { open: 'bottom-sport', id: 'workout-record', label: 'Записать тренировку' },
    { open: 'bottom-nutrition', id: 'meal-add-phone', label: 'Записать еду' },
    { open: 'goals', id: 'measure-add', label: 'Записать замер' },
  ]
  const seen: string[] = []
  for (const screen of cases) {
    if (screen.open === 'goals') await openSection(page, 'goals')
    else await page.getByTestId(screen.open).click()
    const button = page.getByTestId(screen.id)
    await expect(button).toHaveText(screen.label)
    const box = (await button.boundingBox())!
    const paint = await button.evaluate((node) => getComputedStyle(node).backgroundColor)
    seen.push(`${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.width)},${Math.round(box.height)},${paint}`)
  }
  expect(new Set(seen).size, seen.join(' | ')).toBe(1)
})
