import { expect, test, type Page } from '@playwright/test'
import { isPhone, noSideScroll, openSection, pressBack, seedTask, seedTopic, shot } from './helpers'

test.beforeEach(async ({ request, page }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await page.goto('/')
})

async function topicNames(request: import('@playwright/test').APIRequestContext): Promise<string[]> {
  const topics = await (await request.get('/api/v1/topics?include_archived=true')).json()
  return topics.map((t: { name: string }) => t.name)
}

async function startAdding(page: Page) {
  await page.getByTestId(isPhone(page) ? 'topic-add-fab' : 'topic-add').click()
  await expect(page.getByTestId('topic-editor')).toBeVisible()
}

test('an empty list offers to add the first topic', async ({ page }) => {
  await openSection(page, 'topics')
  await expect(page.getByTestId('topics-empty')).toContainText('Тем пока нет')
  await shot(page, 'topics-empty')
})

test('a topic is added inside another one and shown with an indent and its task count', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  await seedTask(request, { title: 'Первая рабочая задача', topicId: work.id })
  await seedTask(request, { title: 'Вторая рабочая задача', topicId: work.id })
  await openSection(page, 'topics')
  await startAdding(page)
  await page.getByTestId('topic-name').fill('Проект «Омега» для крупного заказчика с очень длинным названием')
  await page.getByTestId('topic-parent').selectOption(work.id)
  await page.getByTestId('topic-save').click()
  await expect(page.getByTestId('topic-editor')).toHaveCount(0)
  const rows = page.getByTestId('topic-row')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('2 задачи')
  const parentBox = await rows.first().getByText('Работа', { exact: true }).boundingBox()
  const childBox = await rows.nth(1).getByText('Проект «Омега»', { exact: false }).boundingBox()
  expect(childBox!.x).toBeGreaterThan(parentBox!.x)
  await noSideScroll(page)
  await shot(page, 'topics')
})

test('a description is shown under the name and a child topic keeps its guide line', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  await seedTopic(request, 'Проект «Омега»', work.id, 'Подготовка к сдаче первого этапа и согласование состава работ с заказчиком до конца квартала')
  await openSection(page, 'topics')
  const child = page.getByTestId('topic-row').nth(1)
  await expect(child).toContainText('Подготовка к сдаче первого этапа')
  const box = await child.getByText('Подготовка к сдаче', { exact: false }).boundingBox()
  expect(box!.height).toBeGreaterThan(20)
  await noSideScroll(page)
})

test('a topic cannot become its own descendant and an empty name is explained', async ({ page, request }) => {
  const work = await seedTopic(request, 'Работа')
  await seedTopic(request, 'Отчёты', work.id)
  await openSection(page, 'topics')
  await page.getByTestId('topic-row').filter({ hasText: 'Работа' }).first().click()
  const options = await page.getByTestId('topic-parent').locator('option').allInnerTexts()
  expect(options.map((o) => o.trim())).toEqual(['Верхний уровень'])
  await page.getByTestId('topic-name').fill('')
  await page.getByTestId('topic-save').click()
  await expect(page.getByTestId('topic-editor')).toContainText('Введите название')
})

test('unsaved changes in the topic sheet are not lost silently', async ({ page, request }) => {
  await seedTopic(request, 'Здоровье')
  await openSection(page, 'topics')
  await page.getByTestId('topic-row').click()
  await page.getByTestId('topic-name').fill('Здоровье и спорт')
  expect(await pressBack(page)).toBe(true)
  await expect(page.getByTestId('dirty-dialog')).toBeVisible()
  await page.getByTestId('dirty-keep').click()
  await expect(page.getByTestId('topic-name')).toHaveValue('Здоровье и спорт')
  await page.getByTestId('topic-save').click()
  await expect(page.getByTestId('topic-row')).toContainText('Здоровье и спорт')
  expect(await topicNames(request)).toEqual(['Здоровье и спорт'])
})

test('a topic is archived and deleted only after confirmation', async ({ page, request }) => {
  await seedTopic(request, 'Старое')
  await openSection(page, 'topics')
  await page.getByTestId('topic-row').click()
  await page.getByTestId('topic-archived').click()
  await page.getByTestId('topic-save').click()
  await expect(page.getByTestId('topic-row')).toContainText('В архиве')
  await page.getByTestId('topic-row').click()
  await page.getByTestId('topic-delete').click()
  await expect(page.getByTestId('delete-dialog')).toContainText('Старое')
  await page.getByTestId('delete-cancel').click()
  expect(await topicNames(request)).toEqual(['Старое'])
  await page.getByTestId('topic-delete').click()
  await page.getByTestId('delete-confirm').click()
  await expect(page.getByTestId('topics-empty')).toBeVisible()
  expect(await topicNames(request)).toEqual([])
})
