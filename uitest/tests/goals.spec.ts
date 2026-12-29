import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { day, isPhone, noSideScroll, openSection, resetServer, save, shot, startGoal } from './helpers'

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

async function seedBody(request: APIRequestContext): Promise<void> {
  await save(request, 'body', { weight: 80, fat: 20 }, day(-14), `${day(-14)}T04:00:00Z`)
  await save(request, 'body', { weight: 79, fat: 19 }, day(-7), `${day(-7)}T04:00:00Z`)
}

async function seedFatGoal(request: APIRequestContext): Promise<void> {
  await save(request, 'goal', {
    title: '15% жира',
    area: 'body',
    metric: 'body.fat',
    unit: '%',
    start: 20,
    target: 15,
    author: 'bot',
    log: [{ at: new Date().toISOString(), text: 'Цель записана', by: 'bot' }],
  })
}

async function openGoals(page: Page): Promise<void> {
  await page.goto('/')
  await openSection(page, 'goals')
  await expect(page.getByTestId('goals-view')).toBeVisible()
}

const cardOf = (page: Page, title: string) => page.getByTestId('goal-card').filter({ hasText: title })

test('a goal follows the measured figure and a new measurement moves it', async ({ page, request }) => {
  await seedBody(request)
  await seedFatGoal(request)
  await openGoals(page)
  await expect(page.getByTestId('goal-card')).toContainText('19 → 15 %')
  await page.getByTestId('goal-card').getByRole('button').first().click()
  const sheet = page.getByTestId('goal-sheet')
  await expect(sheet).toContainText('Цель записана')
  await expect(sheet).toContainText('Было')
  await shot(page, 'goal-sheet')
  await sheet.getByTestId('sheet-close').click()

  await page.getByTestId('measure-add').click()
  await page.getByTestId('measure-weight').fill('78,4')
  await page.getByTestId('measure-fat').fill('18')
  await page.getByTestId('measure-save').click()
  await expect(page.getByTestId('goal-card')).toContainText('18 → 15 %')
  await expect(page.getByTestId('body-section')).toContainText('78,4 кг')
  await noSideScroll(page)
  await shot(page, 'goals')
})

test('a goal is created, finished, restored and deleted from its sheet', async ({ page }) => {
  await openGoals(page)
  await expect(page.getByTestId('goals-empty')).toContainText('Целей пока нет')
  await shot(page, 'goals-empty')
  await startGoal(page)
  const editor = page.getByTestId('goal-editor')
  await expect(editor.getByTestId('goal-save')).toBeDisabled()
  await editor.getByTestId('goal-title').fill('Подтянуться 12 раз')
  await editor.getByTestId('goal-start').fill('5')
  await editor.getByTestId('goal-target').fill('12')
  await editor.getByTestId('goal-unit').fill('раз')
  await editor.getByTestId('goal-deadline').fill(day(30))
  await editor.getByTestId('goal-save').click()
  await expect(editor).toHaveCount(0)
  const card = cardOf(page, 'Подтянуться')
  await expect(card).toContainText('5 → 12 раз')
  await expect(card).toContainText('До ')

  await card.getByRole('button').first().click()
  await page.getByTestId('goal-done').click()
  await expect(page.getByTestId('goal-sheet')).toHaveCount(0)
  await expect(page.getByTestId('goals-empty')).toBeVisible()
  await page.getByTestId('goals-closed-toggle').click()
  await expect(page.getByTestId('goals-closed')).toContainText('Достигнута')

  await cardOf(page, 'Подтянуться').getByRole('button').first().click()
  await page.getByTestId('goal-restore').click()
  await expect(page.getByTestId('goal-sheet').getByTestId('goal-done')).toBeVisible()
  await page.getByTestId('goal-sheet').getByTestId('goal-drop').click()
  await expect(page.getByTestId('goal-sheet')).toHaveCount(0)
  await page.getByTestId('goals-closed-toggle').click()
  await cardOf(page, 'Подтянуться').getByRole('button').first().click()
  await page.getByTestId('goal-remove').click()
  await page.getByTestId('delete-cancel').click()
  await expect(page.getByTestId('goal-sheet')).toBeVisible()
  await page.getByTestId('goal-remove').click()
  await page.getByTestId('delete-confirm').click()
  await expect(page.getByTestId('goal-card')).toHaveCount(0)
})

test('a goal can be edited and the metric brings its unit', async ({ page, request }) => {
  await seedFatGoal(request)
  await openGoals(page)
  await page.getByTestId('goal-card').getByRole('button').first().click()
  await page.getByTestId('goal-edit').click()
  const editor = page.getByTestId('goal-editor')
  await expect(page.getByTestId('goal-sheet')).toHaveCount(0)
  await editor.getByTestId('goal-metric').selectOption('body.weight')
  await expect(editor.getByTestId('goal-unit')).toHaveValue('кг')
  await editor.getByTestId('goal-title').fill('Вес 78')
  await editor.getByTestId('goal-save').click()
  await expect(page.getByTestId('goal-card')).toContainText('Вес 78')
})

test('the body is listed with its weekly change and a chart with axis labels', async ({ page, request }) => {
  await seedBody(request)
  await openGoals(page)
  const body = page.getByTestId('body-section')
  await expect(body.getByTestId('body-weight')).toContainText('79 кг')
  await expect(body.getByTestId('body-fat')).toContainText('19 %')
  await expect(body.getByTestId('body-fat')).toContainText('за неделю')
  await expect(body.getByTestId('body-chart')).toBeVisible()
  await body.getByTestId('series-fat').click()
  await expect(body.getByTestId('body-chart')).toContainText('19')
  await noSideScroll(page)
  await shot(page, 'body')
})

test('a single measurement is the main figure and the chart waits for the second one', async ({ page, request }) => {
  await save(request, 'body', { weight: 69, fat: 14 }, day(-1), `${day(-1)}T04:00:00Z`)
  await openGoals(page)
  const body = page.getByTestId('body-section')
  await expect(body.getByTestId('body-weight')).toContainText('69 кг')
  await expect(body.getByTestId('body-weight')).toContainText('измерен')
  await expect(body.getByTestId('body-fat')).toContainText('14 %')
  await expect(body.getByTestId('body-chart-block')).toContainText('Один замер')
  await expect(body.getByTestId('body-chart')).toHaveCount(0)
  await expect(page.getByTestId('measure-add')).toHaveCount(1)
  await expect(page.getByTestId('measure-add')).toHaveText('Записать замер')
  await noSideScroll(page)
  await shot(page, 'body-single')
})

test('the daily expense is explained in words on tap', async ({ page, request }) => {
  await seedBody(request)
  await save(request, 'profile', { sex: 'male', birth_date: '1990-01-01', height: 180, activity: 1.55 })
  await openGoals(page)
  await page.getByTestId('body-expense').getByRole('button').first().click()
  await expect(page.getByTestId('expense-sheet')).toContainText('Столько калорий тело тратит за сутки')
  await shot(page, 'expense')
})

test('the data for calculations are saved from a sheet', async ({ page, request }) => {
  await seedBody(request)
  await openGoals(page)
  await page.getByTestId('open-profile').getByRole('button').first().click()
  const sheet = page.getByTestId('profile-sheet')
  await sheet.getByTestId('sex-female').click()
  await sheet.getByTestId('profile-height').fill('168')
  await sheet.getByTestId('profile-save').click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByTestId('toast')).toContainText('Данные сохранены')
})

test('without measurements the body part invites to record one', async ({ page }) => {
  await openGoals(page)
  await expect(page.getByTestId('body-empty')).toContainText('Замеры')
  await page.getByTestId('measure-add').click()
  await expect(page.getByTestId('measure-save')).toBeDisabled()
  await page.getByTestId('measure-weight').fill('82')
  await expect(page.getByTestId('measure-save')).toBeEnabled()
  await page.getByTestId('sheet-close').click()
  await page.getByTestId('dirty-discard').click()
  await expect(page.getByTestId('measure-sheet')).toHaveCount(0)
})

test('the add button is a floating one on the phone and a header one on the desktop', async ({ page }) => {
  await openGoals(page)
  if (isPhone(page)) {
    await expect(page.getByTestId('goal-add-fab')).toBeVisible()
    await expect(page.getByTestId('goal-add')).toBeHidden()
  } else {
    await expect(page.getByTestId('goal-add')).toBeVisible()
    await expect(page.getByTestId('goal-add-fab')).toBeHidden()
  }
})

test('a failed load is explained and retried', async ({ page, request }) => {
  await seedFatGoal(request)
  let fail = true
  await page.route('**/api/v1/goals', (route) => (fail ? route.abort() : route.continue()))
  await openGoals(page)
  await expect(page.getByTestId('load-error').first()).toContainText('Не удалось загрузить')
  await expect(page.getByTestId('goals-empty')).toHaveCount(0)
  await shot(page, 'goals-error')
  fail = false
  await page.getByTestId('load-error').first().getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByTestId('goal-card')).toContainText('15% жира')
})
