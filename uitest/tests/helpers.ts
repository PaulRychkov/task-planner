import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const shots = process.env.UITEST_SHOTS

export function day(shift = 0): string {
  const d = new Date(Date.now() + (5 * 60 + shift * 24 * 60) * 60_000)
  return d.toISOString().slice(0, 10)
}

export async function save(request: APIRequestContext, kind: string, data: unknown, date?: string, at?: string): Promise<string> {
  const res = await request.post(`/api/v1/records/${kind}`, { data: { data, date, at } })
  expect(res.ok(), await res.text()).toBeTruthy()
  return (await res.json()).id
}

export async function openSection(page: Page, view: string): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) >= 768) return page.getByTestId(`nav-${view}`).click()
  if (['calendar', 'tasks', 'sport', 'nutrition'].includes(view)) return page.getByTestId(`bottom-${view}`).click()
  await page.getByTestId('bottom-more').click()
  await page.getByTestId(`more-${view}`).click()
}

export async function shot(page: Page, name: string): Promise<void> {
  if (!shots) return
  const width = page.viewportSize()?.width ?? 0
  await page.screenshot({ path: `${shots}/${name}-${width}.png`, fullPage: true })
}

export async function noSideScroll(page: Page): Promise<void> {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra).toBeLessThanOrEqual(0)
}

export const program = {
  title: 'Сплит на три дня',
  type: 'strength',
  active: true,
  schedule: { mode: 'cycle' },
  days: [
    { title: 'Грудь', groups: [{ name: 'Грудь', sets: 6, exercises: [] }, { name: 'Трицепс', sets: 4, exercises: [] }] },
    { title: 'Спина', groups: [{ name: 'Спина', sets: 7, exercises: [] }, { name: 'Бицепс', sets: 4, exercises: [] }] },
    { title: 'Ноги', groups: [{ name: 'Квадрицепс', sets: 6, exercises: [] }, { name: 'Икры', sets: 5, exercises: [] }] },
  ],
}

export const oatmeal = {
  title: 'Овсянка с ягодами',
  kind: 'breakfast',
  items: [
    { name: 'Овсянка', grams: 80, nutrients: { kcal: 300, protein: 10.5, fat: 5.5, carbs: 52, fiber: 8, magnesium: 110, iron: 3.4 } },
    { name: 'Черника', grams: 100, nutrients: { kcal: 57, protein: 0.7, fat: 0.3, carbs: 14, fiber: 2.4, vitamin_c: 9.7, flavonoids: 180 } },
  ],
}

export const pizza = {
  title: 'Пицца',
  kind: 'dinner',
  items: [{ name: 'Пицца с колбасой', grams: 400, nutrients: { kcal: 1080, protein: 44, fat: 44, carbs: 124, fiber: 8, salt: 6.1, saturated: 19, added_sugar: 12 } }],
}
