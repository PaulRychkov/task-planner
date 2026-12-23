import { expect, test } from '@playwright/test'
import { day, isPhone, openPlan, openSection, pressBack, save, shot } from './helpers'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
})

test('checkboxes hide sections and their parts', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] })
  await page.goto('/')
  await openPlan(page, 'calendar')
  await expect(page.getByTestId(`cell-${day()}`)).toHaveAttribute('data-state', 'closed')
  await openSection(page, 'settings')
  await shot(page, 'sections')
  await page.getByTestId('feature-parts-sport').click()
  await page.getByTestId('feature-sport.calendar').click()
  await page.getByTestId('sheet-close').click()
  await openPlan(page, 'calendar')
  await expect(page.getByTestId(`cell-${day()}`)).toHaveAttribute('data-state', 'none')
  await openSection(page, 'settings')
  await page.getByTestId('feature-sport').click()
  await expect(page.getByTestId('feature-parts-sport')).toHaveCount(0)
  await expect(page.getByTestId('nav-sport')).toHaveCount(0)
  await expect(page.getByTestId('bottom-sport')).toHaveCount(0)
  await page.reload()
  await openSection(page, 'settings')
  await expect(page.getByTestId('feature-sport')).not.toBeChecked()
})

test('the back button closes the upper window, then returns to Today, and only then leaves the app', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] })
  await page.goto('/')
  await openPlan(page, 'calendar')
  await page.getByTestId(`cell-${day()}`).click()
  await page.getByTestId('day-records').getByTestId('workout-card').click()
  const editor = page.getByTestId('workout-editor')
  await expect(editor).toBeVisible()
  expect(await pressBack(page)).toBe(true)
  await expect(editor).toHaveCount(0)
  if (isPhone(page)) {
    expect(await pressBack(page)).toBe(true)
    await expect(page.getByTestId('day-sheet')).toHaveCount(0)
  }
  await expect(page.getByTestId('plan-screen')).toBeVisible()
  expect(await pressBack(page)).toBe(true)
  await expect(page.getByTestId('today-screen')).toBeVisible()
  expect(await pressBack(page)).toBe(false)
})

test('a day says nothing about workouts and food until they are read', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] })
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.goto('/')
  await expect(page.getByTestId('today-screen')).toBeVisible()
  await page.route('**/api/v1/records/**', async (route) => {
    await held
    await route.continue()
  })
  await openPlan(page, 'calendar')
  if (isPhone(page)) await page.getByTestId(`cell-${day()}`).click()
  const records = page.getByTestId('day-records')
  await expect(page.getByTestId(isPhone(page) ? 'day-sheet' : 'day-panel')).toBeVisible()
  await expect(records).not.toContainText('Тренировки не было')
  await expect(records).not.toContainText('Еда не записана')
  release()
  await expect(records.getByTestId('workout-card')).toContainText('Спина')
  await expect(records).toContainText('Еда не записана')
})
