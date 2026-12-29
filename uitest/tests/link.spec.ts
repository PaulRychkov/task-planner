import { expect, test, type Page } from '@playwright/test'
import { openSection, resetServer, seedTask } from './helpers'

const NEVER = '0001-01-01T00:00:00Z'
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

async function linkIs(page: Page, status: { last_ok: string; trouble: string }): Promise<void> {
  await page.unroute('**/api/v1/link')
  await page.route('**/api/v1/link', (route) => route.fulfill({ json: status }))
}

test.beforeEach(async ({ request, page }) => {
  await resetServer(request)
  await page.addInitScript(() => {
    const app = { GetBackendURL: async () => '', GetSelfRestore: async () => true, SetSelfRestore: async (on: boolean) => on, CloseWindow: async () => undefined, Exit: async () => undefined }
    Object.assign(window, { go: { main: { App: app } } })
  })
})

test('until the first exchange the app says that the data is being loaded', async ({ page }) => {
  await linkIs(page, { last_ok: NEVER, trouble: '' })
  await page.goto('/')
  await expect(page.getByTestId('offline-line')).toContainText('Загружаю данные с сервера')
  await linkIs(page, { last_ok: NEVER, trouble: 'unreachable' })
  await page.reload()
  await expect(page.getByTestId('offline-line')).toContainText('Нет связи, данные ещё не загружены')
  await linkIs(page, { last_ok: ago(0), trouble: '' })
  await page.reload()
  await expect(page.getByTestId('offline-line')).toHaveCount(0)
})

test('before the first exchange the line says that what is on screen is saved here', async ({ page, request }) => {
  await seedTask(request, { title: 'Дело из памяти' })
  await linkIs(page, { last_ok: NEVER, trouble: 'unreachable' })
  await page.goto('/')
  await expect(page.getByTestId('occurrence-row').or(page.getByTestId('today-now')).filter({ hasText: 'Дело из памяти' })).toBeVisible()
  await expect(page.getByTestId('offline-line')).toContainText(/Нет связи\. Показано сохранённое здесь, на .*\d{2}:\d{2}/)
  await expect(page.getByTestId('offline-line')).not.toContainText('ещё не загружены')
})

test('without the server the app keeps working and settings tell when the exchange was', async ({ page }) => {
  await linkIs(page, { last_ok: ago(185), trouble: 'unreachable' })
  await page.goto('/')
  await expect(page.getByTestId('offline-line')).toHaveCount(0)
  await openSection(page, 'settings')
  await expect(page.getByTestId('link-row')).toContainText('Нет связи, последний обмен 3 ч назад. Изменения сохранены здесь и уйдут сами')
  await linkIs(page, { last_ok: ago(0), trouble: '' })
  await page.reload()
  await openSection(page, 'settings')
  await expect(page.getByTestId('link-row')).toContainText('Обновлено только что')
})
