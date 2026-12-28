import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { day, isPhone, noSideScroll, oatmeal, openSection, pizza, resetServer, save, shot, startMeal } from './helpers'

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

async function seedDays(request: APIRequestContext, shifts: number[]): Promise<void> {
  for (const shift of shifts) {
    await save(request, 'meal', oatmeal, day(shift), `${day(shift)}T03:00:00Z`)
    await save(request, 'meal', pizza, day(shift), `${day(shift)}T14:00:00Z`)
  }
}

async function openNutrition(page: Page): Promise<void> {
  await page.goto('/')
  await openSection(page, 'nutrition')
  await expect(page.getByTestId('nutrition-view')).toBeVisible()
}

async function openMeal(page: Page, title: string): Promise<void> {
  await page.getByTestId('meal-card').filter({ hasText: title }).getByRole('button').first().click()
  await expect(page.getByTestId('meal-page')).toBeVisible()
}

test('the day shows what is left, three thin bars and the meals in order', async ({ page, request }) => {
  await seedDays(request, [0])
  await openNutrition(page)
  await expect(page.getByTestId('day-kcal')).toContainText('Осталось')
  await expect(page.getByTestId('macro-protein')).toContainText('из')
  await expect(page.getByTestId('macro-fat')).toContainText('из')
  await expect(page.getByTestId('macro-carbs')).toContainText('из')
  await expect(page.getByTestId('day-mode')).toContainText('Норма')
  const cards = page.getByTestId('meal-card')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('Овсянка с ягодами')
  await expect(cards.first()).toContainText('08:00')
  await expect(cards.first()).toContainText('357 ккал')
  await expect(cards.nth(1)).toContainText('Пицца')
  await noSideScroll(page)
  await shot(page, 'nutrition-day')
})

test('on a phone the meals start on the first screen and the day is one card with three columns', async ({ page, request }) => {
  test.skip(!isPhone(page), 'phone only')
  await seedDays(request, [0])
  await openNutrition(page)
  const hero = page.getByTestId('day-hero')
  await expect(hero.getByTestId('macros').locator('[data-testid^=macro-]')).toHaveCount(3)
  const first = await page.getByTestId('meal-card').first().boundingBox()
  const height = page.viewportSize()?.height ?? 0
  expect(first!.y + first!.height).toBeLessThan(height)
  await expect(page.getByTestId('meal-add-phone')).toBeVisible()
  await expect(page.getByTestId('meal-add')).toBeHidden()
})

test('every link to a nutrition page exists exactly once and is big enough to tap on a phone', async ({ page, request }) => {
  await seedDays(request, [0])
  await openNutrition(page)
  for (const id of ['open-diet', 'open-composition', 'open-dishes', 'open-history', 'open-food']) {
    const link = page.getByTestId(id)
    await expect(link).toHaveCount(1)
    if (isPhone(page)) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})

test('an empty day says so and the days can be switched without going to the future', async ({ page }) => {
  await openNutrition(page)
  await expect(page.getByTestId('meals-empty')).toContainText('Ничего не записано')
  await expect(page.getByTestId('day-label')).toHaveText('Сегодня')
  await expect(page.getByTestId('day-next')).toBeDisabled()
  await page.getByTestId('day-prev').click()
  await expect(page.getByTestId('day-label')).toHaveText('Вчера')
  await expect(page.getByTestId('day-next')).toBeEnabled()
  await shot(page, 'nutrition-empty')
})

test('a meal is added by hand with decimals and broken down product by product', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  const editor = page.getByTestId('meal-editor')
  await expect(editor.getByTestId('meal-save')).toBeDisabled()
  await editor.getByTestId('meal-item-add').click()
  const item = editor.getByTestId('meal-item')
  await item.getByPlaceholder('Продукт').fill('Творог')
  await item.getByLabel('ккал').fill('121')
  await item.getByTestId('item-composition').click()
  await item.getByLabel('белки').pressSequentially('17,5')
  await expect(item.getByLabel('белки')).toHaveValue('17,5')
  await shot(page, 'meal-editor')
  await editor.getByTestId('meal-save').click()
  await expect(editor).toHaveCount(0)
  const card = page.getByTestId('meal-card')
  await expect(card).toContainText('Творог')
  await openMeal(page, 'Творог')
  await expect(page.getByTestId('meal-item-row')).toContainText('17,5')
  await expect(page.getByTestId('meal-sum')).toContainText('121 ккал')
  await noSideScroll(page)
  await shot(page, 'meal-page')
})

test('changing the grams scales the nutrients of the product', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('food-search').fill('куриную грудку')
  await editor.getByTestId('food-hit').first().click()
  const item = editor.getByTestId('meal-item')
  const before = Number((await item.getByLabel('ккал').inputValue()).replace(/\s/g, '').replace(',', '.'))
  expect(before).toBeGreaterThan(0)
  await item.getByRole('button', { name: 'Масса: больше' }).click()
  const after = Number((await item.getByLabel('ккал').inputValue()).replace(/\s/g, '').replace(',', '.'))
  expect(after).toBeGreaterThan(before)
})

test('a product is found by its name and brings its nutrients', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('food-search').fill('куриную грудку')
  await expect(editor.getByTestId('food-hit').first()).toContainText('Куриная грудка запечённая')
  await shot(page, 'food-search')
  await editor.getByTestId('food-hit').first().click()
  await expect(editor.getByTestId('meal-item').getByPlaceholder('Продукт')).toHaveValue('Куриная грудка запечённая')
  await editor.getByTestId('meal-save').click()
  await openMeal(page, 'Куриная грудка')
  await expect(page.getByTestId('meal-item-row')).toContainText('Куриная грудка')
  await noSideScroll(page)
})

test('the editor starts with the products and shows the numbers rounded', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('food-search').fill('куриную грудку')
  await editor.getByTestId('food-hit').first().click()
  const item = editor.getByTestId('meal-item')
  await expect(item.getByLabel('ккал')).toHaveValue(/^\d+$/)
  await expect(item.getByTestId('item-macros')).toContainText('Б ')
  const products = await editor.getByTestId('meal-items').boundingBox()
  const title = await editor.getByTestId('meal-title').boundingBox()
  expect(products!.y).toBeLessThan(title!.y)
})

test('a name nobody knows is reported instead of silence', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  await page.getByTestId('meal-editor').getByTestId('food-search').fill('ъъъъъъъъ')
  await expect(page.getByTestId('food-none')).toContainText('нет')
})

test('the meal page shows weighed portions and the total and does not ask about them', async ({ page, request }) => {
  await seedDays(request, [0])
  await openNutrition(page)
  await openMeal(page, 'Овсянка')
  const panel = page.getByTestId('meal-page')
  await expect(panel.getByTestId('meal-item-row')).toHaveCount(2)
  await expect(panel.getByTestId('meal-item-row').first()).toContainText('80 г')
  await expect(panel.getByTestId('meal-sum')).toContainText('357 ккал')
  await expect(panel.getByTestId('meal-verdict')).toHaveCount(0)
  await expect(panel.getByTestId('meal-summary')).toContainText('Углеводы')
  await expect(panel.getByTestId('meal-micro')).toBeVisible()
  await shot(page, 'meal-page')
})

const estimated = { ...oatmeal, items: oatmeal.items.map((item) => ({ ...item, estimated: true })) }

test('portions estimated by eye are judged once and wait for the bot', async ({ page, request }) => {
  await save(request, 'meal', estimated, day(0), `${day(0)}T03:00:00Z`)
  await openNutrition(page)
  await openMeal(page, 'Овсянка')
  const verdict = page.getByTestId('meal-verdict')
  await expect(page.getByTestId('meal-item-row').first()).toContainText('≈ 80 г')
  await expect(verdict.getByRole('button')).toHaveText(['Меньше', 'Больше', 'Верно'])
  await shot(page, 'meal-page-estimated')
  await verdict.getByTestId('verdict-lower').click()
  await expect(verdict).toContainText('Бот пересчитывает порции')
  await expect(verdict.getByTestId('verdict-lower')).toHaveAttribute('aria-pressed', 'true')
  await expect(verdict.getByTestId('verdict-higher')).toBeDisabled()
  await shot(page, 'meal-page-judged')
})

test('confirmed portions are not asked about again', async ({ page, request }) => {
  await save(request, 'meal', estimated, day(0), `${day(0)}T03:00:00Z`)
  await openNutrition(page)
  await openMeal(page, 'Овсянка')
  await page.getByTestId('verdict-right').click()
  await expect(page.getByTestId('meal-confirmed')).toHaveText('Порции подтверждены')
  await expect(page.getByTestId('meal-verdict')).toHaveCount(0)
})

test('a failed verdict is reported and can be sent again', async ({ page, request }) => {
  await save(request, 'meal', estimated, day(0), `${day(0)}T03:00:00Z`)
  await page.route('**/api/v1/nutrition/meals/*/verdict', (route) => route.abort())
  await openNutrition(page)
  await openMeal(page, 'Овсянка')
  await page.getByTestId('verdict-higher').click()
  await expect(page.getByTestId('toast')).toContainText('Не удалось отправить оценку')
  await expect(page.getByTestId('verdict-higher')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('verdict-higher')).toBeEnabled()
})

test('a meal is edited from its page and deleted only after confirmation', async ({ page, request }) => {
  await seedDays(request, [0])
  await openNutrition(page)
  await openMeal(page, 'Пицца')
  await page.getByTestId('meal-edit').click()
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('meal-title').fill('Пицца на двоих')
  await editor.getByTestId('meal-save').click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByTestId('meal-page')).toContainText('Пицца на двоих')
  await page.getByTestId('meal-remove').click()
  await page.getByTestId('delete-cancel').click()
  await expect(page.getByTestId('meal-page')).toBeVisible()
  await page.getByTestId('meal-remove').click()
  await page.getByTestId('delete-confirm').click()
  await expect(page.getByTestId('meal-page')).toHaveCount(0)
  await expect(page.getByTestId('meal-card')).toHaveCount(1)
})

test('unsaved changes in the meal editor are not lost silently', async ({ page }) => {
  await openNutrition(page)
  await startMeal(page)
  await page.getByTestId('meal-title').fill('Что-то')
  await page.getByTestId('meal-editor').getByTestId('page-close').click()
  await expect(page.getByTestId('dirty-dialog')).toBeVisible()
  await page.getByTestId('dirty-discard').click()
  await expect(page.getByTestId('meal-editor')).toHaveCount(0)
})

test('frequent dishes are one tap away in the meal editor', async ({ page, request }) => {
  await seedDays(request, [-1, -2])
  await openNutrition(page)
  await startMeal(page)
  const editor = page.getByTestId('meal-editor')
  await editor.getByTestId('dish-pick').filter({ hasText: 'Овсянка' }).click()
  await expect(editor.getByTestId('meal-title')).toHaveValue('Овсянка с ягодами')
  await expect(editor.getByTestId('meal-item')).toHaveCount(2)
  await editor.getByTestId('meal-save').click()
  await expect(page.getByTestId('meal-card')).toHaveCount(1)
})

test('with fewer than three days the diet gets no score and says why', async ({ page, request }) => {
  await seedDays(request, [-1])
  await openNutrition(page)
  await page.getByTestId('open-diet').click()
  const diet = page.getByTestId('diet-page')
  await expect(diet.getByTestId('diet-days')).toContainText('1 день из 14')
  await expect(diet.getByTestId('score-note')).toContainText('Оценки пока нет: мало записей — полных дней с едой 1, нужно 3.')
  await diet.getByTestId('period-7').click()
  await expect(diet.getByTestId('diet-days')).toContainText('1 день из 7')
  await expect(diet.getByTestId('diet-score')).toHaveCount(0)
  await shot(page, 'diet-few')
})

test('the diet is judged over days: the conclusion in words first, the numbers below', async ({ page, request }) => {
  await seedDays(request, [-3, -2, -1])
  await openNutrition(page)
  await page.getByTestId('open-diet').click()
  const diet = page.getByTestId('diet-page')
  await expect(diet.getByTestId('diet-days')).toContainText('3 дня из 14')
  await expect(diet.getByTestId('score-note')).toHaveCount(0)
  await expect(diet.getByTestId('diet-score')).toContainText(/Оценка рациона \d+ из 100/)
  await expect(diet.getByTestId('score-part-fiber')).toHaveCount(0)
  await diet.getByTestId('diet-score-open').click()
  await expect(diet.getByTestId('score-part-fiber')).toContainText('из')
  await expect(diet.getByTestId('score-part-salt')).toContainText('при пределе')
  await expect(diet.getByTestId('score-part-micros')).toContainText('не учтено')
  await expect(diet.getByTestId('diet-score')).toContainText('пересчитаны на 100')
  await noSideScroll(page)
  await shot(page, 'diet-score')
  await diet.getByTestId('diet-score-open').click()
  await expect(diet.getByTestId('findings')).toContainText('оль')
  const more = diet.getByTestId('findings-more')
  if ((await more.count()) > 0) {
    await expect(more).toContainText('Показать все')
    await more.click()
    await expect(more).toHaveText('Свернуть')
  }
  await expect(diet.getByTestId('macros')).toContainText('Белки')
  await expect(diet.getByTestId('nutrient-groups')).toContainText('Магний')
  await expect(diet.getByTestId('calories-day')).toHaveCount(3)
  await noSideScroll(page)
  await shot(page, 'diet-overview')
  await diet.getByTestId('calories-day').first().click()
  await expect(page.getByTestId('diet-page')).toHaveCount(0)
  await expect(page.getByTestId('meal-card')).toHaveCount(2)
})

test('dishes are sorted by what is useful and a dish can be starred or eaten again', async ({ page, request }) => {
  await seedDays(request, [-3, -2, -1])
  await openNutrition(page)
  await page.getByTestId('open-dishes').click()
  const dishes = page.getByTestId('dishes-page')
  await dishes.getByTestId('dish-order').selectOption('calories')
  await expect(dishes.getByTestId('dish-card').first()).toContainText('Пицца')
  await dishes.getByTestId('dish-order').selectOption('best')
  await expect(dishes.getByTestId('dish-card').first()).toContainText('Овсянка')
  await shot(page, 'dishes')
  await dishes.getByTestId('dish-card').first().getByTestId('dish-star').click()
  await expect(page.getByLabel('Убрать из избранного')).toHaveCount(1)
  await dishes.getByTestId('dish-card').first().getByRole('button').first().click()
  const sheet = page.getByTestId('dish-sheet')
  await expect(sheet.getByTestId('dish-item')).toHaveCount(2)
  await sheet.getByTestId('dish-eat').click()
  const editor = page.getByTestId('meal-editor')
  await expect(editor.getByTestId('meal-title')).toHaveValue('Овсянка с ягодами')
  await editor.getByTestId('meal-save').click()
  await expect(editor).toHaveCount(0)
})

test('the history groups the meals by day and opens a meal', async ({ page, request }) => {
  await seedDays(request, [-3, -2, -1])
  await openNutrition(page)
  await page.getByTestId('open-history').click()
  const history = page.getByTestId('history-page')
  await expect(history.getByTestId('history-day')).toHaveCount(3)
  await expect(history.getByTestId('history-meal')).toHaveCount(6)
  await expect(history.getByTestId('history-day').first().getByTestId('history-meal')).toHaveCount(2)
  await expect(history.getByTestId('history-day').first().getByRole('progressbar')).toHaveCount(1)
  await shot(page, 'food-history')
  await history.getByTestId('history-meal').first().getByRole('button').first().click()
  await expect(page.getByTestId('meal-page')).toBeVisible()
  await page.getByTestId('meal-page').getByTestId('page-close').click()
  await expect(history).toBeVisible()
})

test('the product table records a product in one more step', async ({ page }) => {
  await openNutrition(page)
  await page.getByTestId('open-food').click()
  const table = page.getByTestId('food-table-page')
  await table.getByTestId('food-search').fill('гречка')
  await table.getByTestId('food-hit').first().click()
  const editor = page.getByTestId('meal-editor')
  await expect(editor.getByTestId('meal-item')).toHaveCount(1)
  await editor.getByTestId('meal-save').click()
  await expect(page.getByTestId('meal-card')).toHaveCount(1)
})

test('the composition of the day lists vitamins and minerals', async ({ page, request }) => {
  await seedDays(request, [0])
  await openNutrition(page)
  await page.getByTestId('open-composition').click()
  await expect(page.getByTestId('composition-page').getByTestId('nutrient-groups')).toContainText('Магний')
  await shot(page, 'composition')
})

test('a failed load is explained and retried, an empty list is not shown instead', async ({ page, request }) => {
  await seedDays(request, [0])
  let fail = true
  await page.route('**/api/v1/records/meal**', (route) => (fail ? route.abort() : route.continue()))
  await openNutrition(page)
  await expect(page.getByTestId('load-error').first()).toContainText('Не удалось загрузить')
  await expect(page.getByTestId('meals-empty')).toHaveCount(0)
  await shot(page, 'nutrition-error')
  fail = false
  await page.getByTestId('load-error').first().getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByTestId('meal-card')).toHaveCount(2)
})

test('while the day loads a placeholder is shown instead of an empty day', async ({ page, request }) => {
  await seedDays(request, [0])
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/api/v1/records/meal**', async (route) => {
    await held
    await route.continue()
  })
  await openNutrition(page)
  await expect(page.getByTestId('skeleton')).toBeVisible()
  await expect(page.getByTestId('meals-empty')).toHaveCount(0)
  await shot(page, 'nutrition-loading')
  release()
  await expect(page.getByTestId('meal-card')).toHaveCount(2)
})
