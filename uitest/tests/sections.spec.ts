import { expect, test } from '@playwright/test'
import { day, noSideScroll, oatmeal, openSection, pizza, program, save, shot } from './helpers'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
})

test('a planned workout is recorded with sets and weights and appears in the history and the calendar', async ({ page, request }) => {
  await save(request, 'program', program)
  await page.goto('/')
  await openSection(page, 'sport')
  await expect(page.getByTestId('planned-card')).toContainText('Грудь')
  await page.getByTestId('planned-done').click()
  const chest = page.getByTestId('group-card').first()
  await expect(chest).toContainText('Грудь')
  await shot(page, 'workout-editor')
  await page.getByTestId('workout-save').click()
  await expect(page.getByTestId('workout-card')).toContainText('записана')
  await noSideScroll(page)
  await shot(page, 'sport-now')

  await page.getByTestId('tab-history').click()
  await expect(page.getByTestId('workout-card')).toHaveCount(1)
  await page.getByTestId('tab-program').click()
  await expect(page.getByTestId('program-card')).toContainText('Квадрицепс')
  await shot(page, 'sport-program')

  await openSection(page, 'calendar')
  const cell = page.getByTestId(`cell-${day()}`)
  await expect(cell.getByTestId('mark-workout')).toBeVisible()
  await expect(page.getByTestId(`cell-${day(1)}`).getByTestId('mark-planned')).toBeVisible()
  await noSideScroll(page)
  await shot(page, 'calendar')
  await cell.getByTestId('mark-workout').click()
  await expect(page.getByTestId('day-records')).toContainText('Трицепс')
  await shot(page, 'calendar-day')
})

test('the stated number of sets stays when only some exercises are named', async ({ page, request }) => {
  await save(request, 'workout', {
    title: 'Бицепс',
    type: 'strength',
    status: 'confirmed',
    groups: [{ name: 'Бицепс', order: 1, planned_sets: 6, sets: 6, exercises: [{ name: 'Молотки', sets: 3, weight: 14, reps: 12 }] }],
  })
  await page.goto('/')
  await openSection(page, 'sport')
  await page.getByTestId('tab-history').click()
  const card = page.getByTestId('workout-card')
  await expect(card).toContainText('6 подходов')
  await card.getByRole('button').first().click()
  const group = page.getByTestId('group-card')
  await expect(group).toContainText('6 подходов')
  await group.getByPlaceholder('Своё упражнение').fill('Паук')
  await group.getByRole('button', { name: 'Добавить' }).click()
  await expect(group).toContainText('6 подходов')
  await group.getByLabel('Убрать упражнение').first().click()
  await expect(group).toContainText('3 подхода')
})

test('a meal is added by hand with decimals and broken down product by product', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'nutrition')
  await page.getByTestId('meal-add').click()
  await page.getByTestId('meal-item-add').click()
  const item = page.getByTestId('meal-item')
  await item.getByPlaceholder('Продукт').fill('Творог')
  await item.getByLabel('ккал').fill('121')
  await item.getByLabel('белки').pressSequentially('17,5')
  await expect(item.getByLabel('белки')).toHaveValue('17,5')
  await shot(page, 'meal-editor')
  await page.getByTestId('meal-save').click()
  const card = page.getByTestId('meal-card')
  await expect(card).toContainText('Творог')
  await card.getByLabel('Разбор').click()
  await expect(card.getByTestId('meal-table')).toContainText('17,5')
  await noSideScroll(page)
})

test('a product is found by its name and brings its nutrients', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'nutrition')
  await page.getByTestId('meal-add').click()
  await page.getByTestId('food-search').fill('куриную грудку')
  await expect(page.getByTestId('food-hit').first()).toContainText('Куриная грудка запечённая')
  await shot(page, 'food-search')
  await page.getByTestId('food-hit').first().click()
  await expect(page.getByTestId('meal-item').getByPlaceholder('Продукт')).toHaveValue('Куриная грудка запечённая')
  await page.getByTestId('meal-save').click()
  const card = page.getByTestId('meal-card')
  await card.getByLabel('Разбор').click()
  await expect(card.getByTestId('meal-table')).toContainText('Куриная грудка')
  await noSideScroll(page)
})

test('the diet is judged over days and dishes are sorted by what is useful', async ({ page, request }) => {
  for (const shift of [-3, -2, -1]) {
    await save(request, 'meal', oatmeal, day(shift), `${day(shift)}T03:00:00Z`)
    await save(request, 'meal', pizza, day(shift), `${day(shift)}T14:00:00Z`)
  }
  await page.goto('/')
  await openSection(page, 'nutrition')
  await page.getByTestId('tab-overview').click()
  await expect(page.getByTestId('findings')).toContainText('оль')
  await expect(page.getByTestId('nutrient-groups')).toContainText('Магний')
  await noSideScroll(page)
  await shot(page, 'diet-overview')

  await page.getByTestId('tab-dishes').click()
  await page.getByTestId('order-calories').click()
  await expect(page.getByTestId('dish-card').first()).toContainText('Пицца')
  await page.getByTestId('order-best').click()
  await expect(page.getByTestId('dish-card').first()).toContainText('Овсянка')
  await shot(page, 'dishes')
  await page.getByTestId('dish-card').first().getByTestId('dish-star').click()
  await expect(page.getByLabel('Убрать из избранного')).toHaveCount(1)

  await page.getByTestId('tab-history').click()
  await expect(page.getByTestId('meal-card')).toHaveCount(6)
  await shot(page, 'food-history')
})

test('a goal follows the measured figure', async ({ page, request }) => {
  await save(request, 'body', { weight: 80, fat: 20 }, day(-14), `${day(-14)}T04:00:00Z`)
  await save(request, 'body', { weight: 79, fat: 19 }, day(-7), `${day(-7)}T04:00:00Z`)
  await save(request, 'goal', {
    title: '15% жира', area: 'body', metric: 'body.fat', unit: '%', start: 20, target: 15, author: 'bot',
    log: [{ at: new Date().toISOString(), text: 'Цель записана', by: 'bot' }],
  })
  await page.goto('/')
  await openSection(page, 'goals')
  await expect(page.getByTestId('goal-card')).toContainText('19 %')
  await page.getByTestId('goal-log').click()
  await expect(page.getByTestId('goal-card')).toContainText('Цель записана')
  await page.getByTestId('measure-add').click()
  await page.getByTestId('measure-weight').fill('78,4')
  await page.getByTestId('measure-fat').fill('18')
  await page.getByTestId('measure-save').click()
  await expect(page.getByTestId('goal-card')).toContainText('18 %')
  await expect(page.getByTestId('body-section')).toContainText('78,4 кг')
  await noSideScroll(page)
  await shot(page, 'goals')
})

test('checkboxes hide sections and their parts', async ({ page, request }) => {
  await save(request, 'program', program)
  await page.goto('/')
  await openSection(page, 'app')
  await shot(page, 'sections')
  await page.getByTestId('feature-sport.calendar').click()
  await openSection(page, 'calendar')
  await expect(page.getByTestId('mark-planned')).toHaveCount(0)
  await openSection(page, 'app')
  await page.getByTestId('feature-sport').click()
  await expect(page.getByTestId('feature-sport.program')).toBeDisabled()
  await expect(page.getByTestId('nav-sport')).toHaveCount(0)
  await expect(page.getByTestId('bottom-sport')).toHaveCount(0)
  await page.reload()
  await openSection(page, 'app')
  await expect(page.getByTestId('feature-sport')).not.toBeChecked()
})

test('the back button closes the upper window, then the lower one, and only then leaves the app', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] })
  const back = () => page.evaluate(() => !window.dispatchEvent(new Event('app-back', { cancelable: true })))
  await page.goto('/')
  await openSection(page, 'calendar')
  await page.getByTestId(`cell-${day()}`).getByTestId('mark-workout').click()
  const records = page.getByTestId('day-records')
  await records.getByTestId('workout-card').getByRole('button').first().click()
  const editor = page.getByRole('dialog')
  await expect(editor).toBeVisible()
  expect(await back()).toBe(true)
  await expect(editor).toHaveCount(0)
  await expect(records).toBeVisible()
  expect(await back()).toBe(true)
  await expect(records).toHaveCount(0)
  expect(await back()).toBe(false)
})

test('a day says nothing about workouts and food until they are read', async ({ page, request }) => {
  await save(request, 'workout', { title: 'Спина', type: 'strength', status: 'confirmed', groups: [{ name: 'Спина', order: 1, sets: 7, exercises: [] }] })
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.goto('/')
  await openSection(page, 'calendar')
  await page.route('**/api/v1/records/**', async (route) => {
    await held
    await route.continue()
  })
  await page.getByTestId(`cell-${day()}`).getByTestId('mark-workout').click()
  const records = page.getByTestId('day-records')
  await expect(records).toContainText('Питание')
  await expect(records).not.toContainText('Тренировки не было')
  await expect(records).not.toContainText('Еда не записана')
  release()
  await expect(records.getByTestId('workout-card')).toContainText('Спина')
  await expect(records).toContainText('Еда не записана')
})
