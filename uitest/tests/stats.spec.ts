import { expect, test } from '@playwright/test'
import { completeVia, day, noSideScroll, occurrenceOf, openSection, seedTask, seedTopic, shot } from './helpers'

test.beforeEach(async ({ request }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
})

test('the main number, the chart with values on tap and the topics are shown for the chosen period', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  const home = await seedTopic(request, 'Дом')
  for (const [title, shift, topic] of [
    ['Отчёт', 0, work.id],
    ['Письма', -1, work.id],
    ['Уборка', -1, home.id],
    ['Звонок', -2, work.id],
  ] as const) {
    await seedTask(request, { title, shift, topicId: topic, effort: 60 })
    await completeVia(request, (await occurrenceOf(request, title)).id)
  }
  await seedTask(request, { title: 'Забытое дело', shift: -3 })
  await page.goto('/')
  await openSection(page, 'stats')
  await expect(page.getByTestId('stats-completed')).toHaveText('4')
  await expect(page.getByTestId('stats-main')).toContainText('Не сделано')
  await expect(page.getByTestId('stats-missed')).toHaveText('1')
  await expect(page.getByTestId('stats-skipped')).toHaveText('0')
  await page.getByTestId(`bar-${day()}`).click()
  await expect(page.getByTestId('stats-readout')).toContainText('выполнено 1')
  await page.getByTestId(`bar-${day(-1)}`).click()
  await expect(page.getByTestId('stats-readout')).toContainText('выполнено 2')
  await expect(page.getByTestId('stats-readout')).toContainText(/\d{1,2} [а-я]+/)
  await expect(page.getByTestId('stats-topics')).toContainText('Работа')
  await expect(page.getByTestId('stats-topics')).toContainText('3 ч')
  await noSideScroll(page)
  await shot(page, 'stats')
  await page.getByTestId('period-7').click()
  await expect(page.getByTestId('stats-completed')).toHaveText('4')
  await page.getByTestId('period-30').click()
  await expect(page.getByTestId('bar-chart').locator('g[role=button]')).toHaveCount(30)
  await shot(page, 'stats-30')
})

test('a hint under the chart is a single short line until a bar is chosen', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'stats')
  const readout = page.getByTestId('stats-readout')
  await expect(readout).toContainText('Нажмите на любой столбик')
  expect(await readout.locator('span').evaluate((node) => node.getClientRects().length)).toBe(1)
  await page.getByTestId(`bar-${day()}`).click()
  await expect(readout).not.toContainText('Нажмите на любой столбик')
  await page.getByTestId(`bar-${day()}`).click()
  await expect(readout).toContainText('Нажмите на любой столбик')
})

test('today is the last bar of the chart, whatever the time zone offset is', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'stats')
  const bars = page.getByTestId('bar-chart').locator('g[role=button]')
  await expect(bars).toHaveCount(14)
  await expect(bars.last()).toHaveAttribute('data-testid', `bar-${day()}`)
  await expect(bars.first()).toHaveAttribute('data-testid', `bar-${day(-13)}`)
})

test('an empty period says there is nothing yet instead of drawing nothing', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'stats')
  await expect(page.getByTestId('stats-completed')).toHaveText('0')
  await expect(page.getByTestId('stats-topics')).toContainText('Пока нечего показать')
  await shot(page, 'stats-empty')
})
