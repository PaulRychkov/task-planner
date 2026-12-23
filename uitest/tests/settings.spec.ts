import { expect, test, type Page } from '@playwright/test'
import { noSideScroll, openSection, shot } from './helpers'

test.beforeEach(async ({ request, page }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await page.goto('/')
  await openSection(page, 'settings')
})

test('sections are switches, their parts open in a sheet and the bot has its own group', async ({ page }) => {
  await expect(page.getByTestId('features-section')).toContainText('Спорт')
  await expect(page.getByTestId('bot-section')).toContainText('Советы бота')
  await expect(page.getByTestId('feature-parts-sport')).toContainText('5 из 5')
  await page.getByTestId('feature-parts-sport').click()
  await expect(page.getByTestId('feature-parts-sheet')).toContainText('Рабочие веса')
  await shot(page, 'settings-parts')
  await page.getByTestId('feature-sport.weights').click()
  await expect(page.getByTestId('feature-sport.weights')).not.toBeChecked()
  await page.getByTestId('sheet-close').click()
  await expect(page.getByTestId('feature-parts-sport')).toContainText('4 из 5')
  await noSideScroll(page)
})

test('a switched off section leaves the navigation and returns with its switch', async ({ page }) => {
  const nav = page.getByTestId(/^(nav|bottom)-nutrition$/)
  await expect(nav).toHaveCount(1)
  await page.getByTestId('feature-nutrition').click()
  await expect(nav).toHaveCount(0)
  await expect(page.getByTestId('feature-sport')).toBeChecked()
  await page.getByTestId('feature-nutrition').click()
  await expect(nav).toHaveCount(1)
})

test('checks of the phone and the close buttons are absent in a plain browser', async ({ page }) => {
  await expect(page.getByTestId('checks-section')).toHaveCount(0)
  await expect(page.getByTestId('app-section')).toHaveCount(0)
})

test.describe('on a phone', () => {
  const check = (id: string, title: string, state: string, action = 'Открыть') => ({ id, title, state, detail: `про ${title}`, action, required: true })
  const open = async (page: Page, checks: object[]) => {
    await page.addInitScript((list) => {
      const nothing = () => undefined
      Object.assign(window, {
        AndroidHost: {
          openSync: nothing, selfRestore: () => true, setSelfRestore: nothing, closeApp: nothing, turnOff: nothing, exitApp: nothing,
          checks: () => JSON.stringify(list), openCheck: nothing,
        },
      })
    }, checks)
    await page.goto('/')
    await openSection(page, 'settings')
  }

  test('what Android cannot tell and a lost network are not red marks', async ({ page }) => {
    await open(page, [check('battery', 'Батарея', 'ok'), check('autostart', 'Автозапуск', 'unknown'), check('sync', 'Связь с сервером', 'warn', '')])
    await expect(page.getByTestId('notes-section')).toContainText('Автозапуск')
    await expect(page.getByTestId('notes-section')).toContainText('Связь с сервером')
    await expect(page.getByTestId('notes-section').locator('.text-danger')).toHaveCount(0)
    await expect(page.getByTestId('checks-section')).toHaveCount(0)
    await shot(page, 'settings-phone-notes')
    await noSideScroll(page)
  })

  test('only a missing permission asks for attention', async ({ page }) => {
    await open(page, [check('battery', 'Батарея', 'missing'), check('autostart', 'Автозапуск', 'unknown')])
    await expect(page.getByTestId('checks-section')).toContainText('Батарея')
    await expect(page.getByTestId('checks-section')).not.toContainText('Автозапуск')
    await expect(page.getByTestId('checks-section').locator('.text-danger')).toHaveCount(1)
  })
})
