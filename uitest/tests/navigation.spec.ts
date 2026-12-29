import { expect, test } from '@playwright/test'
import { chooseDay, completeVia, day, isPhone, occurrenceOf, openSection, pressBack, seedTask, seedTopic, openPlan } from './helpers'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
})

test('the phone has a bottom bar with always visible labels and a More page with current values', async ({ page, request }) => {
  test.skip(!isPhone(page), 'phone only')
  await seedTopic(request, 'Работа')
  await seedTask(request, { title: 'Разобрать почту' })
  await completeVia(request, (await occurrenceOf(request, 'Разобрать почту')).id)
  await page.goto('/')
  for (const [id, label] of [['today', 'Сегодня'], ['plan', 'План'], ['sport', 'Спорт'], ['nutrition', 'Питание'], ['more', 'Ещё']]) {
    await expect(page.getByTestId(`bottom-${id}`)).toContainText(label)
  }
  await page.getByTestId('bottom-more').click()
  await expect(page.getByTestId('more-screen')).toBeVisible()
  await expect(page.getByTestId('more-topics')).toContainText('1')
  await expect(page.getByTestId('more-stats')).toContainText('1 за неделю')
})

test('the desktop has a rail with every section written out and no More', async ({ page }) => {
  test.skip(isPhone(page), 'desktop only')
  await page.goto('/')
  for (const id of ['today', 'plan', 'sport', 'nutrition', 'goals', 'stats', 'topics', 'settings']) {
    await expect(page.getByTestId(`nav-${id}`)).toBeVisible()
  }
  await expect(page.getByTestId('bottom-more')).toHaveCount(0)
})

test('a phone turned sideways shows every section of the rail at once', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only')
  await page.setViewportSize({ width: 844, height: 360 })
  await page.goto('/')
  for (const id of ['today', 'plan', 'sport', 'nutrition', 'goals', 'stats', 'topics', 'settings']) {
    await expect(page.getByTestId(`nav-${id}`)).toBeInViewport({ ratio: 1 })
  }
  await page.getByTestId('nav-settings').click()
  await expect(page.getByTestId('settings-screen')).toBeVisible()
})

test('back leaves a More sub page for More, then for Today, then exits', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only')
  await page.goto('/')
  await openSection(page, 'topics')
  await expect(page.getByTestId('topics-screen')).toBeVisible()
  expect(await pressBack(page)).toBe(true)
  await expect(page.getByTestId('more-screen')).toBeVisible()
  expect(await pressBack(page)).toBe(true)
  await expect(page.getByTestId('today-screen')).toBeVisible()
  expect(await pressBack(page)).toBe(false)
})

test('every tab opens at its own place, not where the previous tab was scrolled', async ({ page, request }) => {
  test.skip(!isPhone(page), 'phone only')
  for (let i = 0; i < 22; i++) await seedTask(request, { title: `Дело ${i + 1}`, time: `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}` })
  await page.goto('/')
  await page.getByTestId('bottom-plan').click()
  await page.getByTestId('plan-tab-tasks').click()
  await expect(page.getByText('Дело 22')).toBeAttached()
  await page.mouse.move(195, 400)
  await page.mouse.wheel(0, 1500)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  const planOffset = await page.evaluate(() => window.scrollY)
  await page.getByTestId('bottom-nutrition').click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByTestId('bottom-sport').click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByTestId('bottom-plan').click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(planOffset)
})

test('the address hash selects the screen and the plan tab', async ({ page }) => {
  await page.goto('/#/plan/tasks')
  await expect(page.getByTestId('tasks-pane')).toBeVisible()
  await page.getByTestId(isPhone(page) ? 'view-day' : 'plan-tab-calendar').click()
  await expect(page.getByTestId('calendar-pane')).toBeVisible()
  expect(page.url()).toContain('#/plan/calendar')
})

test('coming back to the app refreshes data without closing what is being edited', async ({ page, request }) => {
  await page.goto('/')
  await page.getByTestId('task-add').click()
  await page.getByTestId('task-title').fill('Задача, которую нельзя потерять')
  await seedTask(request, { title: 'Появилась на сервере' })
  await page.evaluate(() => {
    window.dispatchEvent(new Event('app-resumed'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByTestId('task-title')).toHaveValue('Задача, которую нельзя потерять')
  await page.getByTestId('page-close').click()
  await page.getByTestId('dirty-discard').click()
  await expect(page.getByTestId('occurrence-row').filter({ hasText: 'Появилась на сервере' })).toBeVisible()
})

test('a lost connection is shown as a thin line and disappears when it returns', async ({ page }) => {
  await page.goto('/')
  let offline = true
  await page.route('**/healthz', (route) => (offline ? route.abort() : route.continue()))
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByTestId('offline-line')).toContainText('Нет связи с сервером')
  offline = false
  await page.getByTestId('offline-line').getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByTestId('offline-line')).toHaveCount(0)
})

test('the planned day opens in the calendar when a date is chosen', async ({ page, request }) => {
  await seedTask(request, { title: 'Встреча по проекту', shift: 2, time: '15:00' })
  await page.goto('/')
  await openPlan(page, 'calendar')
  await chooseDay(page, 2)
  await expect(page.getByTestId(isPhone(page) ? `time-column-${day(2)}` : 'day-panel')).toContainText('Встреча по проекту')
})
