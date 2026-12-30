import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { LONG_TITLES, chooseDay, day, freezeClock, isPhone, noSideScroll, oatmeal, occurrenceOf, occurrencesBetween, openPlan, pressBack, program, save, seedTask, seedTopic, shot } from './helpers'

test.beforeEach(async ({ request, page }) => {
  test.skip(!isPhone(page), 'phone only')
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await freezeClock(page, '06:00')
})

async function open(page: Page) {
  await page.goto('/')
  await openPlan(page, 'calendar')
  await expect(page.getByTestId('calendar-pane')).toBeVisible()
}

const column = (page: Page, shift = 0) => page.getByTestId(`time-column-${day(shift)}`)
const block = (page: Page, title: string, shift = 0) => column(page, shift).getByTestId('time-block').filter({ hasText: title })
const chosen = (page: Page, shift: number) => expect(page.getByTestId(`cell-${day(shift)}`)).toHaveAttribute('aria-pressed', 'true')
const scrollTop = (page: Page) => page.getByTestId('time-scroll').evaluate((node) => node.scrollTop)

async function taskOf(request: APIRequestContext, title: string) {
  const tasks = await (await request.get('/api/v1/tasks')).json()
  return tasks.find((t: { title: string }) => t.title === title)
}

async function finger(page: Page) {
  const session = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: { x: number; y: number }) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  const glide = async (from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) => {
    for (let i = 1; i <= steps; i++) {
      await send('touchMove', { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps })
      await page.waitForTimeout(16)
    }
  }
  return {
    swipe: async (from: { x: number; y: number }, to: { x: number; y: number }) => {
      await send('touchStart', from)
      await glide(from, to)
      await send('touchEnd')
      await page.waitForTimeout(150)
    },
    hold: async (from: { x: number; y: number }, to: { x: number; y: number }, beforeRelease?: () => Promise<void>) => {
      await send('touchStart', from)
      await page.waitForTimeout(600)
      await glide(from, to)
      await beforeRelease?.()
      await send('touchEnd')
    },
  }
}

async function centre(page: Page, title: string) {
  const box = (await block(page, title).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 24) }
}

test('the header is compact and the hour grid puts every block at its own time and length', async ({ page, request }) => {
  await seedTask(request, { title: 'Планёрка', time: '07:00', duration: 60 })
  await seedTask(request, { title: 'Отчёт', time: '09:30', duration: 45 })
  await seedTask(request, { title: 'Зарядка', time: '06:00', duration: 30 })
  await open(page)
  await expect(block(page, 'Планёрка')).toContainText('07:00–08:00')
  const header = (await page.getByTestId('calendar-header').boundingBox())!
  expect(header.height).toBeLessThanOrEqual(110)
  const col = (await column(page).boundingBox())!
  const hour = col.height / 24
  for (const [title, start, length] of [['Планёрка', 7, 60], ['Отчёт', 9.5, 45], ['Зарядка', 6, 30]] as const) {
    const box = (await block(page, title).boundingBox())!
    expect(Math.abs(box.y - col.y - start * hour), `${title} top`).toBeLessThan(1.5)
    expect(Math.abs(box.height - (length / 60) * hour), `${title} height`).toBeLessThan(3)
    expect(box.width, `${title} width`).toBeGreaterThan(col.width - 6)
  }
  expect((await block(page, 'Отчёт').boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await expect(page.getByTestId('now-line')).toBeVisible()
  await expect(page.getByTestId('time-marker')).toHaveText('06:00')
  await shot(page, 'calendar-day-blocks')
})

test('a block inside a long one is drawn over it and neither loses half of the width', async ({ page, request }) => {
  await seedTask(request, { title: 'Работа', time: '10:00', duration: 540 })
  await seedTask(request, { title: 'Обед', time: '14:00', duration: 60 })
  await open(page)
  const col = (await column(page).boundingBox())!
  const work = (await block(page, 'Работа').boundingBox())!
  const lunch = (await block(page, 'Обед').boundingBox())!
  expect(work.width).toBeGreaterThan(col.width - 6)
  expect(lunch.width).toBeGreaterThan(col.width * 0.85)
  expect(lunch.x).toBeGreaterThan(work.x + 8)
  expect(lunch.y).toBeGreaterThan(work.y)
  expect(lunch.y + lunch.height).toBeLessThan(work.y + work.height)
})

test('events that really collide stand side by side, and a short one never covers its neighbour', async ({ page, request }) => {
  await seedTask(request, { title: 'Созвон', time: '07:00', duration: 60 })
  await seedTask(request, { title: 'Приём', time: '07:15', duration: 60 })
  await seedTask(request, { title: 'Первое', time: '09:00', duration: 15 })
  await seedTask(request, { title: 'Второе', time: '09:15', duration: 15 })
  await open(page)
  const a = (await block(page, 'Созвон').boundingBox())!
  const b = (await block(page, 'Приём').boundingBox())!
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + 1)
  const first = (await block(page, 'Первое').boundingBox())!
  const second = (await block(page, 'Второе').boundingBox())!
  expect(first.y + first.height).toBeLessThanOrEqual(second.y + 0.5)
})

test('the grid opens at the current time today and at the first event on another day', async ({ page, request }) => {
  await freezeClock(page, '15:00')
  await seedTask(request, { title: 'Вечер', shift: 1, time: '12:00', duration: 60 })
  await open(page)
  const hour = (await column(page).boundingBox())!.height / 24
  await expect.poll(async () => Math.round((await scrollTop(page)) / hour)).toBe(14)
  await chooseDay(page, 1)
  await expect.poll(async () => (await block(page, 'Вечер', 1).boundingBox())!.y - (await page.getByTestId('time-scroll').boundingBox())!.y).toBeLessThan(hour * 1.5)
})

test('a tap on an empty time shows a draft and opens a new event there, and closing removes it', async ({ page }) => {
  await open(page)
  await expect(page.getByTestId('grid-hint')).toContainText('Нажмите на время')
  await expect(page.getByTestId('untimed-strip')).toHaveCount(0)
  await page.getByTestId('time-scroll').evaluate((node) => (node.scrollTop = 14 * (node.scrollHeight / 24)))
  const col = (await column(page).boundingBox())!
  const hour = col.height / 24
  await page.touchscreen.tap(col.x + col.width / 2, col.y + (15 + 20 / 60) * hour)
  await expect(page.getByTestId('task-editor')).toBeVisible()
  await expect(page.getByTestId('draft-block')).toContainText('15:00–15:30')
  await expect(page.getByTestId('task-time')).toHaveValue('15:00')
  await expect(page.getByTestId('task-date')).toHaveValue(day())
  await page.getByTestId('page-close').click()
  await expect(page.getByTestId('task-editor')).toHaveCount(0)
  await expect(page.getByTestId('draft-block')).toHaveCount(0)

  await page.touchscreen.tap(col.x + col.width / 2, col.y + (16 + 40 / 60) * hour)
  await expect(page.getByTestId('task-time')).toHaveValue('16:30')
  await page.getByTestId('task-title').fill('Стрижка')
  await page.getByTestId('task-save').click()
  await expect(block(page, 'Стрижка')).toContainText('16:30–17:00')
  await expect(page.getByTestId('draft-block')).toHaveCount(0)
  await expect(page.getByTestId('grid-hint')).toHaveCount(0)
})

test('a swipe turns the day and three days, a vertical drag only scrolls', async ({ page, request }) => {
  await seedTask(request, { title: 'Завтрашнее', shift: 1, time: '09:00', duration: 60 })
  await open(page)
  const touch = await finger(page)
  await chosen(page, 0)

  const before = await scrollTop(page)
  await touch.swipe({ x: 220, y: 650 }, { x: 205, y: 350 })
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(before + 100)
  await chosen(page, 0)

  await page.waitForTimeout(400)
  await touch.swipe({ x: 330, y: 500 }, { x: 60, y: 510 })
  await expect(column(page, 1)).toBeVisible()
  await expect(column(page, 0)).toHaveCount(0)
  await expect(block(page, 'Завтрашнее', 1)).toBeVisible()
  await expect(page.getByTestId('occurrence-sheet')).toHaveCount(0)

  await touch.swipe({ x: 60, y: 500 }, { x: 330, y: 505 })
  await chosen(page, 0)

  await page.getByTestId('view-3days').click()
  await expect(column(page, 2)).toBeVisible()
  await touch.swipe({ x: 330, y: 500 }, { x: 60, y: 505 })
  await expect(column(page, 3)).toBeVisible()
  await expect(column(page, 2)).toHaveCount(0)
  await page.getByTestId('calendar-today').click()
  await expect(column(page, 0)).toBeVisible()
})

test('a swipe on the week strip turns the week', async ({ page }) => {
  await open(page)
  const touch = await finger(page)
  const strip = (await page.getByTestId('week-strip').boundingBox())!
  await touch.swipe({ x: 330, y: strip.y + strip.height / 2 }, { x: 60, y: strip.y + strip.height / 2 })
  await chosen(page, 7)
  await expect(column(page, 7)).toBeVisible()
})

test('holding a one-off block moves it by quarters of an hour and undo puts it back', async ({ page, request }) => {
  await seedTask(request, { title: 'Стоматолог', time: '07:00', duration: 60 })
  await open(page)
  const touch = await finger(page)
  const from = await centre(page, 'Стоматолог')
  const hour = (await column(page).boundingBox())!.height / 24
  await touch.hold(from, { x: from.x, y: from.y + hour * 1.55 }, async () => {
    await expect(page.getByTestId('drag-ghost')).toContainText('08:30–09:30')
    await expect(page.getByTestId('time-marker')).toHaveText('08:30')
  })
  await expect(page.getByTestId('toast')).toContainText('Перенесено на 08:30')
  await expect(block(page, 'Стоматолог')).toContainText('08:30–09:30')
  await expect.poll(async () => (await taskOf(request, 'Стоматолог')).start_time_minutes).toBe(510)
  await expect(page.getByTestId('occurrence-sheet')).toHaveCount(0)
  await chosen(page, 0)
  await page.getByTestId('toast').getByRole('button', { name: 'Отменить' }).click()
  await expect.poll(async () => (await taskOf(request, 'Стоматолог')).start_time_minutes).toBe(420)
  await expect(block(page, 'Стоматолог')).toContainText('07:00–08:00')
})

test('moving a repeating block asks first, because the time is shared by all days', async ({ page, request }) => {
  await seedTask(request, { title: 'Зал', kind: 'daily', time: '07:00', duration: 60 })
  await open(page)
  const touch = await finger(page)
  const hour = (await column(page).boundingBox())!.height / 24
  let from = await centre(page, 'Зал')
  await touch.hold(from, { x: from.x, y: from.y + hour })
  await expect(page.getByTestId('move-dialog')).toContainText('08:00')
  await expect(page.getByTestId('move-dialog')).toContainText('повторяющееся')
  await page.getByTestId('move-cancel').click()
  await expect(block(page, 'Зал')).toContainText('07:00–08:00')
  expect((await taskOf(request, 'Зал')).start_time_minutes).toBe(420)

  await page.waitForTimeout(500)
  from = await centre(page, 'Зал')
  await touch.hold(from, { x: from.x, y: from.y + hour })
  await page.getByTestId('move-all').click()
  await expect.poll(async () => (await taskOf(request, 'Зал')).start_time_minutes).toBe(480)
  await expect(block(page, 'Зал')).toContainText('08:00–09:00')
})

test('a tap on a block opens the sheet, where it is completed, skipped or postponed', async ({ page, request }) => {
  await seedTask(request, { title: 'Созвон', time: '07:00', duration: 60 })
  await seedTask(request, { title: 'Приём', time: '09:00', duration: 60 })
  await open(page)
  await block(page, 'Созвон').click()
  await page.getByTestId('sheet-complete').click()
  await expect(block(page, 'Созвон')).toHaveAttribute('data-state', 'done')
  await block(page, 'Приём').click()
  await page.getByTestId('sheet-postpone').click()
  await expect(block(page, 'Приём')).toHaveCount(0)
  await chooseDay(page, 1)
  await expect(block(page, 'Приём', 1)).toBeVisible()
})

test('the line above the grid holds to-dos, goals, the workout and food in one row and folds the rest', async ({ page, request }) => {
  for (const title of ['Купить подарок', 'Отправить документы', 'Позвонить маме', 'Разобрать почту', 'Полить цветы']) await seedTask(request, { title })
  await seedTask(request, { title: 'Английский', effort: 60 })
  await seedTask(request, { title: 'Алгоритмы', effort: 45 })
  await save(request, 'program', program)
  await request.post('/api/v1/records/meal', { data: { data: oatmeal, date: day(), at: `${day()}T03:00:00Z` } })
  await open(page)
  const strip = page.getByTestId('untimed-strip')
  await expect(strip.getByTestId('goals-chip')).toContainText('1 ч 45 мин')
  await expect(strip.getByTestId('goals-chip')).toHaveAttribute('aria-label', 'Цели на день: 1 ч 45 мин')
  await expect(strip.getByTestId('food-chip')).toContainText('357')
  await expect(strip.getByTestId('workout-chip')).toContainText('Грудь')
  await expect(strip.getByTestId('strip-more')).toContainText(/ещё \d|\d (дело|дела|дел)/)
  expect((await strip.boundingBox())!.height).toBeLessThanOrEqual(56)

  await strip.getByTestId('strip-more').click()
  await expect(page.getByTestId('day-sheet').getByTestId('day-tasks').getByTestId('occurrence-row')).toHaveCount(5)
  await shot(page, 'calendar-day-sheet')
  await page.getByTestId('sheet-close').click()

  await strip.getByTestId('goals-chip').click()
  await page.getByTestId('day-sheet').getByTestId('day-goals').getByTestId('occurrence-row').filter({ hasText: 'Английский' }).getByText('Английский').first().click()
  await expect(page.getByTestId('occurrence-sheet')).toContainText('Английский')
  expect(await pressBack(page)).toBe(true)
  expect(await pressBack(page)).toBe(true)

  await strip.getByTestId('food-chip').click()
  await expect(page.getByTestId('records-sheet')).toContainText('Овсянка')
  await expect(page.getByTestId('records-sheet').getByTestId('planned-card')).toHaveCount(0)
  await page.getByTestId('sheet-close').click()
  await strip.getByTestId('workout-chip').click()
  await expect(page.getByTestId('records-sheet').getByTestId('planned-card')).toContainText('Грудь')
  await expect(page.getByTestId('records-sheet')).not.toContainText('Овсянка')
})

test('without a workout and food the line shows only to-dos, which are ticked right there', async ({ page, request }) => {
  await seedTask(request, { title: 'Купить подарок' })
  await seedTask(request, { title: 'Полить цветы' })
  await open(page)
  const strip = page.getByTestId('untimed-strip')
  await expect(strip.getByTestId('food-chip')).toHaveCount(0)
  await expect(strip.getByTestId('workout-chip')).toHaveCount(0)
  await expect(strip.getByTestId('goals-chip')).toHaveCount(0)
  await strip.getByTestId('occurrence-done').first().click()
  await expect.poll(async () => (await (await request.get(`/api/v1/occurrences?from=${day()}&to=${day()}&status=completed`)).json()).length).toBe(1)
})

test('when the next event is far off a line leads to it, and it goes away once the event is in sight', async ({ page, request }) => {
  await freezeClock(page, '09:00')
  await seedTask(request, { title: 'Вечерний созвон', time: '22:00', duration: 60 })
  await open(page)
  const next = page.getByTestId('next-line')
  await expect(next).toContainText('Дальше: в 22:00')
  await expect(next).toContainText('Вечерний созвон')
  const marker = (await page.getByTestId('time-marker').boundingBox())!
  const view = (await page.getByTestId('time-scroll').boundingBox())!
  expect(marker.y).toBeGreaterThanOrEqual(view.y)
  await shot(page, 'calendar-next-line')
  await next.click()
  await expect(block(page, 'Вечерний созвон')).toBeInViewport()
  await expect(next).toHaveCount(0)
})

test('with nothing left today the line leads to tomorrow', async ({ page, request }) => {
  await freezeClock(page, '21:00')
  await seedTask(request, { title: 'Утренняя планёрка', shift: 1, time: '09:00', duration: 30 })
  await open(page)
  await expect(page.getByTestId('next-line')).toContainText('Дальше: завтра в 09:00')
  await page.getByTestId('next-line').click()
  await expect(block(page, 'Утренняя планёрка', 1)).toBeInViewport()
})

test('the list is a named view beside the calendar ones', async ({ page, request }) => {
  await seedTask(request, { title: 'Разобрать почту' })
  await open(page)
  await expect(page.getByTestId('plan-tab-tasks')).toHaveText('Список')
  await page.getByTestId('plan-tab-tasks').click()
  await expect(page.getByTestId('tasks-pane')).toContainText('Разобрать почту')
  await expect(page.getByTestId('plan-tab-tasks')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByTestId('bottom-plan')).toHaveAttribute('aria-current', 'page')
  await expect(page.getByTestId('task-add')).toHaveText('Добавить задачу')
  await page.getByTestId('view-month').click()
  await expect(page.getByTestId('month-grid')).toBeVisible()
  await expect(page.getByTestId('view-month')).toHaveAttribute('aria-selected', 'true')
})

test('a topic keeps its own colour in the grid, the month and the list', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  const home = await seedTopic(request, 'Дом')
  await seedTask(request, { title: 'Отчёт', time: '07:00', duration: 60, topicId: work.id })
  await seedTask(request, { title: 'Уборка', time: '09:00', duration: 60, topicId: home.id })
  await open(page)
  const fill = (title: string) => block(page, title).evaluate((node) => getComputedStyle(node).backgroundColor)
  const [first, second] = [await fill('Отчёт'), await fill('Уборка')]
  expect(first).not.toBe(second)
  await page.getByTestId('view-month').click()
  const dots = page.getByTestId(`cell-${day()}`).locator('[data-dot]')
  await expect(dots).toHaveCount(2)
  expect(await dots.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor))).toEqual([first, second])
  await page.getByTestId('plan-tab-tasks').click()
  const dot = page.getByTestId('task-row').filter({ hasText: 'Отчёт' }).getByTestId('topic-dot')
  expect(await dot.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(first)
})

test('a past day keeps its workout and food history one tap away', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] }, day(-1))
  await request.post('/api/v1/records/meal', { data: { data: oatmeal, date: day(-1), at: `${day(-1)}T03:00:00Z` } })
  await open(page)
  await page.getByTestId('calendar-picker').click()
  await page.getByTestId(`pick-${day(-1)}`).click()
  await expect(page.getByTestId('untimed-strip').getByTestId('workout-chip')).toHaveAttribute('data-state', 'done')
  await page.getByTestId('untimed-strip').getByTestId('workout-chip').click()
  await expect(page.getByTestId('records-sheet').getByTestId('workout-card')).toContainText('Спина')
  await page.getByTestId('sheet-close').click()
  await page.getByTestId(`cell-${day(-1)}`).click()
  await expect(page.getByTestId('day-sheet')).toContainText('Овсянка')
  await expect(page.getByTestId('day-sheet').getByTestId('workout-card')).toContainText('Спина')
})

test('the date picker jumps far away', async ({ page, request }) => {
  await seedTask(request, { title: 'Далёкое', shift: 40, time: '12:00', duration: 60 })
  await open(page)
  await page.getByTestId('calendar-picker').click()
  const target = page.getByTestId(`pick-${day(40)}`)
  for (let i = 0; i < 3 && (await target.count()) === 0; i++) await page.getByTestId('picker-next').click()
  await target.click()
  await expect(page.getByTestId('date-picker')).toHaveCount(0)
  await expect(block(page, 'Далёкое', 40)).toBeVisible()
})

test('the month marks each day, lists the chosen one below and leads into it', async ({ page, request }) => {
  await seedTask(request, { title: 'Декларация', shift: 2 })
  await seedTask(request, { title: 'Распорядок', kind: 'daily', time: '08:00', duration: 30 })
  await save(request, 'program', program)
  await open(page)
  await page.getByTestId('view-month').click()
  const cell = page.getByTestId(`cell-${day(2)}`)
  await expect(cell).toHaveAttribute('aria-label', /Декларация/)
  await expect(cell.locator('[data-dot]')).toHaveCount(1)
  await expect(cell).toHaveAttribute('data-state', 'open')
  await expect(page.getByTestId(`cell-${day()}`)).toHaveAttribute('aria-label', /Грудь/)
  await expect(page.getByTestId(`cell-${day()}`)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('agenda-row').filter({ hasText: 'Распорядок' })).toContainText('08:00')
  await expect(page.getByTestId('agenda-workout')).toContainText('Грудь')
  await noSideScroll(page)
  await shot(page, 'calendar-month')
  await cell.click()
  await expect(cell).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('month-grid')).toBeVisible()
  await expect(page.getByTestId('agenda-row').filter({ hasText: 'Декларация' })).toBeVisible()
  await page.getByTestId('month-open-day').click()
  await expect(column(page, 2)).toBeVisible()
  await expect(page.getByTestId('view-day')).toHaveAttribute('aria-selected', 'true')
  expect(await pressBack(page)).toBe(true)
  await expect(page.getByTestId('month-grid')).toBeVisible()
  await expect(page.getByTestId('view-month')).toHaveAttribute('aria-selected', 'true')
  await page.getByTestId(`cell-${day(2)}`).click()
  await expect(column(page, 2)).toBeVisible()
})

test('a swipe turns the month without an empty flash', async ({ page, request }) => {
  await seedTask(request, { title: 'Скоро', shift: 33 })
  await open(page)
  await page.getByTestId('view-month').click()
  const title = await page.getByTestId('calendar-title').innerText()
  const touch = await finger(page)
  const grid = (await page.getByTestId('month-grid').boundingBox())!
  await touch.swipe({ x: 330, y: grid.y + grid.height / 2 }, { x: 60, y: grid.y + grid.height / 2 + 5 })
  await expect(page.getByTestId('calendar-title')).not.toHaveText(title)
  await expect(page.getByTestId('month-grid')).toBeVisible()
  await page.getByTestId('calendar-today').click()
  await expect(page.getByTestId('calendar-title')).toHaveText(title)
})

test('the chosen view survives a restart, the drilled day does not replace it', async ({ page }) => {
  await open(page)
  await expect(page.getByTestId('view-day')).toHaveAttribute('aria-selected', 'true')
  await page.getByTestId('view-3days').click()
  await page.reload()
  await openPlan(page, 'calendar')
  await expect(page.getByTestId('view-3days')).toHaveAttribute('aria-selected', 'true')
  await page.getByTestId(`head-${day(1)}`).click()
  await expect(page.getByTestId('view-day')).toHaveAttribute('aria-selected', 'true')
  expect(await pressBack(page)).toBe(true)
  await expect(column(page, 0)).toBeVisible()
  await expect(column(page, 2)).toBeVisible()
  await page.reload()
  await openPlan(page, 'calendar')
  await expect(page.getByTestId('view-3days')).toHaveAttribute('aria-selected', 'true')
})

test('at 360 px nothing is cut off or scrolls sideways in any view', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await seedTask(request, { title: LONG_TITLES[0], time: '07:00', duration: 60 })
  await seedTask(request, { title: LONG_TITLES[1] })
  await seedTask(request, { title: LONG_TITLES[2], effort: 295 })
  await save(request, 'program', program)
  await request.post('/api/v1/records/meal', { data: { data: oatmeal, date: day(), at: `${day()}T03:00:00Z` } })
  await open(page)
  for (const view of ['view-day', 'view-3days', 'view-month', 'plan-tab-tasks']) {
    await page.getByTestId(view).click()
    await noSideScroll(page)
    const clipped = await page.getByTestId('calendar-header').evaluate((header) =>
      Array.from(header.querySelectorAll<HTMLElement>('button, h2'))
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return box.right > window.innerWidth + 0.5 || box.left < -0.5 || el.scrollWidth > el.clientWidth + 1
        })
        .map((el) => el.textContent ?? el.getAttribute('aria-label')),
    )
    expect(clipped, view).toEqual([])
    if (view !== 'plan-tab-tasks') {
      const bottom = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
      expect(bottom, `${view} fits the screen`).toBeLessThanOrEqual(0)
    }
    await shot(page, `calendar-360-${view}`)
  }
})

test('a day shows a skeleton while it loads and says so when it cannot be read', async ({ page }) => {
  let fail = true
  await page.route('**/api/v1/occurrences**', async (route) => {
    if (fail) await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":{"code":"internal","message":"сервер занят"}}' })
    else await route.continue()
  })
  await open(page)
  await expect(page.getByTestId('load-error')).toContainText('Не удалось загрузить')
  await expect(page.getByTestId('grid-hint')).toHaveCount(0)
  fail = false
  await page.getByTestId('load-error').getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByTestId('load-error')).toHaveCount(0)
  await expect(page.getByTestId('grid-hint')).toBeVisible()
})

test('a completed event stays in the grid as done', async ({ page, request }) => {
  await seedTask(request, { title: 'Тренировка', time: '07:00', duration: 60 })
  await open(page)
  const id = (await occurrenceOf(request, 'Тренировка')).id
  await request.post(`/api/v1/occurrences/${id}/complete`)
  await page.evaluate(() => window.dispatchEvent(new Event('app-resumed')))
  await expect(block(page, 'Тренировка')).toHaveAttribute('data-state', 'done')
})

test('the title of a long block stays in sight while its middle is on screen', async ({ page, request }) => {
  await seedTask(request, { title: 'Работа', time: '10:00', duration: 540 })
  await open(page)
  await expect(block(page, 'Работа')).toBeVisible()
  await page.getByTestId('time-scroll').evaluate((node) => (node.scrollTop = 13 * (node.scrollHeight / 24)))
  const view = (await page.getByTestId('time-scroll').boundingBox())!
  const title = (await block(page, 'Работа').getByText('Работа', { exact: true }).boundingBox())!
  expect(title.y).toBeGreaterThanOrEqual(view.y)
  expect(title.y - view.y).toBeLessThan(12)
})

test('at 130% text size on a narrow phone the header fits and the month marks stay inside their days', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await save(request, 'program', program)
  await seedTask(request, { title: 'Обед', time: '07:00', duration: 60 })
  await seedTask(request, { title: 'Английский', effort: 60 })
  await open(page)
  await page.addStyleTag({ content: ':root{--fs:1.3}' })
  await expect.poll(async () => (await page.getByTestId('untimed-strip').boundingBox())!.height).toBeLessThanOrEqual(96)
  const cut = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-testid="calendar-header"] :is(button, h2, [role="tablist"]), [data-testid="time-grid"] [aria-hidden] > span, [data-testid="month-grid"] [aria-current="date"] span span'))
        .filter((el) => el.offsetParent !== null && !el.closest('[inert], [data-swipe-track] > [aria-hidden]'))
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 ? true : box.left < -0.5 || box.right > window.innerWidth + 0.5
        })
        .map((el) => el.textContent),
    )
  for (const view of ['day', '3days', 'month']) {
    await page.getByTestId(`view-${view}`).click()
    await noSideScroll(page)
    await expect.poll(cut, { message: view }).toEqual([])
  }
  const cell = (await page.getByTestId(`cell-${day()}`).boundingBox())!
  const marks = (await page.getByTestId(`cell-${day()}`).getByTestId('day-dots').boundingBox())!
  expect(marks.y + marks.height).toBeLessThanOrEqual(cell.y + cell.height + 0.5)
  await expect(page.getByTestId('agenda-row')).toHaveCount(2)
})

test('a long name keeps to its lines in the grid and in the month', async ({ page, request }) => {
  await seedTask(request, { title: LONG_TITLES[0], time: '07:00', duration: 60 })
  await seedTask(request, { title: LONG_TITLES[1] })
  await open(page)
  const event = block(page, LONG_TITLES[0])
  const name = (await event.getByText(LONG_TITLES[0], { exact: true }).boundingBox())!
  const hours = (await event.getByText('07:00', { exact: true }).boundingBox())!
  expect(name.y + name.height).toBeLessThanOrEqual(hours.y + 1)
  expect(await event.getByText(LONG_TITLES[0], { exact: true }).evaluate((node) => getComputedStyle(node).overflow)).toBe('hidden')
  await page.getByTestId('view-month').click()
  for (const title of [LONG_TITLES[0], LONG_TITLES[1]]) {
    const entry = page.getByTestId('agenda-row').getByText(title, { exact: true })
    const lines = await entry.evaluate((node) => Math.round(node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight)))
    expect(lines, title).toBeGreaterThanOrEqual(1)
    expect(lines, title).toBeLessThanOrEqual(2)
  }
})

test('the name of a long block never slides under the block that lies on it', async ({ page, request }) => {
  await seedTask(request, { title: 'Работа', time: '10:00', duration: 540 })
  await seedTask(request, { title: 'Обед', time: '14:00', duration: 60 })
  await open(page)
  await expect(block(page, 'Обед')).toBeVisible()
  const hour = (await column(page).boundingBox())!.height / 24
  const names = [block(page, 'Работа').getByText('Работа', { exact: true }).first(), block(page, 'Работа').getByTestId('block-again')]
  for (let minutes = 9 * 60; minutes <= 18 * 60; minutes += 10) {
    await page.getByTestId('time-scroll').evaluate((node, top) => (node.scrollTop = top), (minutes / 60) * hour)
    const lunch = (await block(page, 'Обед').boundingBox())!
    const head = (await names[0].boundingBox())!
    const again = (await names[1].getByText('Работа').boundingBox())!
    expect(head.y + head.height, `head at ${minutes}`).toBeLessThanOrEqual(lunch.y + 0.5)
    expect(again.y, `again at ${minutes}`).toBeGreaterThanOrEqual(lunch.y + lunch.height - 0.5)
  }
})

test('while the day loads the grid already stands at the current time', async ({ page }) => {
  await freezeClock(page, '15:00')
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/v1/occurrences**', async (route) => {
    await held
    await route.continue()
  })
  await open(page)
  await expect(page.getByTestId('grid-skeleton').first()).toBeAttached()
  const hour = (await column(page).boundingBox())!.height / 24
  await expect.poll(async () => Math.round((await scrollTop(page)) / hour)).toBe(14)
  const view = (await page.getByTestId('time-scroll').boundingBox())!
  const shown = await page.getByTestId('grid-skeleton').evaluateAll((nodes, top) => nodes.filter((node) => node.getBoundingClientRect().bottom > top).length, view.y)
  expect(shown).toBeGreaterThan(0)
  release()
  await expect(page.getByTestId('grid-skeleton')).toHaveCount(0)
  expect(Math.round((await scrollTop(page)) / hour)).toBe(14)
})

test('at 130% text size on a narrow phone the day chips keep to one row and a moved time is shown whole', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await seedTask(request, { title: 'Купить продукты на неделю' })
  await seedTask(request, { title: 'Отчёт', effort: 165 })
  await seedTask(request, { title: 'Планёрка', time: '09:00', duration: 30 })
  const usual = await seedTask(request, { title: 'Прогулка', kind: 'daily', time: '21:00', duration: 30 })
  const today = (await occurrencesBetween(request, 0, 0)).find((o) => o.task?.title === 'Прогулка')!
  expect((await request.post(`/api/v1/occurrences/${today.id}/skip`)).ok()).toBeTruthy()
  const moved = { title: 'Прогулка', recurrence_kind: 'once', start_date: day(), start_time_minutes: 1320, estimated_duration_minutes: 30, source: 'day_change', external_id: `${usual.id}:${day()}` }
  expect((await request.post('/api/v1/tasks', { data: moved })).ok()).toBeTruthy()
  await save(request, 'program', program)
  await request.post('/api/v1/records/meal', { data: { data: oatmeal, date: day(), at: `${day()}T03:00:00Z` } })
  await open(page)
  await page.addStyleTag({ content: ':root{--fs:1.3}' })
  const strip = page.getByTestId('untimed-strip')
  await expect(strip.getByTestId('food-chip')).toBeVisible()
  await expect(strip.getByTestId('workout-chip')).toBeVisible()
  await expect.poll(async () => (await strip.boundingBox())!.height).toBeLessThanOrEqual(60)
  await shot(page, 'calendar-130-strip')
  await page.getByTestId('bottom-today').click()
  const row = page.getByTestId('occurrence-row').filter({ hasText: 'Прогулка' })
  const frame = (await row.boundingBox())!
  for (const part of ['только сегодня,', 'обычно 21:00']) {
    const text = row.getByText(part, { exact: true })
    await expect(text).toBeVisible()
    const box = (await text.boundingBox())!
    expect(box.x + box.width, part).toBeLessThanOrEqual(frame.x + frame.width)
    expect(await text.evaluate((node) => node.scrollWidth - node.clientWidth), part).toBeLessThanOrEqual(1)
  }
})


test('sideways the column beside the hours shows a long task title whole', async ({ page, request }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await seedTask(request, { title: 'Купить продукты на следующую неделю' })
  await open(page)
  const title = page.getByTestId('untimed-strip').getByTestId('strip-task').getByText('Купить продукты на следующую неделю')
  await expect(title).toBeVisible()
  expect(await title.evaluate((node) => Math.max(node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight))).toBeLessThanOrEqual(1)
  await shot(page, 'calendar-side-long-title')
})
