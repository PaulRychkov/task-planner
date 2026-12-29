import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { LONG_TITLES, day, freezeClock, isPhone, noSideScroll, oatmeal, openPlan, openSection, program, save, seedTask, seedTopic, shot, type Section } from './helpers'

const PHONE_WIDTHS = [360, 390, 412]
const MIN_TARGET = 44

test.beforeEach(async ({ request, page }) => {
  expect((await request.post('/__test/reset')).ok()).toBeTruthy()
  await freezeClock(page, '06:00')
  await seedRealistic(request)
})

async function seedRealistic(request: APIRequestContext): Promise<void> {
  const work = await seedTopic(request, 'Работа')
  const project = await seedTopic(request, 'Проект «Омега» для крупного заказчика', work.id, 'Подготовка к сдаче первого этапа')
  const study = await seedTopic(request, 'Учёба')
  await seedTask(request, { title: LONG_TITLES[0], shift: -2, topicId: work.id })
  await seedTask(request, { title: LONG_TITLES[1], shift: -1, topicId: project.id })
  await seedTask(request, { title: 'Созвон с командой проекта', time: '10:30', duration: 45, topicId: project.id })
  await seedTask(request, { title: 'Утренняя зарядка', time: '07:15', duration: 15 })
  await seedTask(request, { title: LONG_TITLES[2], effort: 90, topicId: work.id })
  await seedTask(request, { title: LONG_TITLES[3], effort: 50, topicId: study.id })
  await seedTask(request, { title: 'Купить продукты на неделю', shift: 1 })
  await seedTask(request, { title: 'Разобрать документы', shift: 3, kind: 'weekdays' })
  await request.post('/api/v1/records/program', { data: { data: program } })
  await request.post('/api/v1/records/meal', { data: { data: oatmeal, date: day(), at: `${day()}T03:00:00Z` } })
  await save(request, 'goal', { title: 'Сбросить вес до 78 кг', area: 'body', metric: 'body.weight', unit: 'кг', start: 82, target: 78, author: 'bot', log: [] })
  await save(request, 'body', { weight: 80.5, fat: 19 }, day(-1), `${day(-1)}T04:00:00Z`)
}

interface ScreenCase {
  name: string
  open: (page: Page) => Promise<void>
  ready: string
  touch: boolean
  phoneOnly?: boolean
}

const via = (section: Section) => async (page: Page) => {
  await page.goto('/')
  await openSection(page, section)
}

const SCREENS: ScreenCase[] = [
  { name: 'today', open: via('today'), ready: 'today-screen', touch: true },
  { name: 'plan-calendar', open: async (page) => { await page.goto('/'); await openPlan(page, 'calendar') }, ready: 'calendar-pane', touch: true },
  { name: 'plan-tasks', open: async (page) => { await page.goto('/'); await openPlan(page, 'tasks') }, ready: 'tasks-pane', touch: true },
  { name: 'more', open: async (page) => { await page.goto('/'); await page.getByTestId('bottom-more').click() }, ready: 'more-screen', touch: true, phoneOnly: true },
  { name: 'topics', open: via('topics'), ready: 'topics-screen', touch: true },
  { name: 'stats', open: via('stats'), ready: 'stats-screen', touch: true },
  { name: 'settings', open: via('settings'), ready: 'settings-screen', touch: true },
  { name: 'sport', open: via('sport'), ready: 'sport-view', touch: true },
  { name: 'nutrition', open: via('nutrition'), ready: 'nutrition-view', touch: true },
  { name: 'goals', open: via('goals'), ready: 'goals-view', touch: true },
]

async function brokenLabels(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('dl dt'))
      .filter((label) => {
        const node = label.firstChild
        if (!node || node.nodeType !== Node.TEXT_NODE) return false
        const range = document.createRange()
        return Array.from((node.textContent ?? '').matchAll(/\S+/g)).some((word) => {
          range.setStart(node, word.index ?? 0)
          range.setEnd(node, (word.index ?? 0) + word[0].length)
          return range.getClientRects().length > 1
        })
      })
      .map((label) => label.textContent ?? ''),
  )
}

async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const selector = 'button, a[href], input:not([type=hidden]), select, textarea, [role=switch], [role=tab]'
    return Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter((el) => {
        const box = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && !el.hasAttribute('data-short') && (box.width < min || box.height < min)
      })
      .map((el) => {
        const box = el.getBoundingClientRect()
        return `${el.tagName.toLowerCase()}[${el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? el.textContent?.slice(0, 24)}] ${Math.round(box.width)}x${Math.round(box.height)}`
      })
  }, MIN_TARGET)
}

for (const width of PHONE_WIDTHS) {
  test(`phone ${width}: every screen fits the width and has comfortable touch targets`, async ({ page }) => {
    test.skip(!isPhone(page), 'phone only')
    await page.setViewportSize({ width, height: 800 })
    for (const screen of SCREENS) {
      await screen.open(page)
      await expect(page.getByTestId(screen.ready)).toBeVisible()
      await page.waitForTimeout(150)
      await noSideScroll(page)
      if (screen.touch) expect(await smallTargets(page), screen.name).toEqual([])
      await shot(page, screen.name)
    }
  })

  test(`phone ${width}: the task form and the task sheet fit and are comfortable`, async ({ page }) => {
    test.skip(!isPhone(page), 'phone only')
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await page.getByTestId('task-add').click()
    await page.getByTestId('task-title').fill(LONG_TITLES[0])
    await page.getByTestId('task-kind').selectOption('days_of_week')
    await noSideScroll(page)
    expect(await smallTargets(page), 'quick add').toEqual([])
    await shot(page, 'task-quick')
    await page.getByTestId('task-details').click()
    await page.getByTestId('type-event').click()
    await page.getByTestId('task-more').click()
    await noSideScroll(page)
    expect(await page.evaluate(() => {
      const editor = document.querySelector('[data-testid=task-editor]')!
      return Array.from(editor.querySelectorAll<HTMLElement>('*')).filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).length
    })).toBe(0)
    expect(await smallTargets(page)).toEqual([])
    await shot(page, 'task-editor')
    await page.getByTestId('page-close').click()
    await page.getByTestId('dirty-discard').click()
    const card = page.getByTestId('today-now').filter({ has: page.getByTestId('now-title').filter({ hasText: 'Созвон с командой' }) })
    await page.getByTestId('occurrence-row').filter({ hasText: 'Созвон с командой' }).or(card).locator('[data-testid="now-open"], button:not([data-testid="occurrence-done"])').click()
    await expect(page.getByTestId('occurrence-sheet')).toBeVisible()
    expect(await smallTargets(page)).toEqual([])
    await shot(page, 'occurrence-sheet')
  })
}

test('desktop: every screen fits the width', async ({ page }) => {
  test.skip(isPhone(page), 'desktop only')
  for (const screen of SCREENS.filter((s) => !s.phoneOnly)) {
    await screen.open(page)
    await expect(page.getByTestId(screen.ready)).toBeVisible()
    await page.waitForTimeout(150)
    await noSideScroll(page)
    await shot(page, screen.name)
  }
})

test('desktop: the task form opens as a side panel with the sticky footer', async ({ page }) => {
  test.skip(isPhone(page), 'desktop only')
  await page.goto('/')
  await page.getByTestId('task-add').click()
  const editor = page.getByTestId('task-editor')
  const box = await editor.locator(':scope > div').boundingBox()
  expect(Math.round(box!.width)).toBeLessThanOrEqual(520)
  expect(box!.x + box!.width).toBeGreaterThanOrEqual(1279)
  await expect(page.getByTestId('task-save')).toBeVisible()
  await shot(page, 'task-editor')
})

test('phone at 130% text size keeps the main screens and the form inside the width', async ({ page }) => {
  test.skip(!isPhone(page), 'phone only')
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.addStyleTag({ content: ':root{--fs:1.3}' })
  for (const screen of SCREENS.filter((s) => ['today', 'plan-calendar', 'plan-tasks', 'more', 'settings', 'stats', 'sport', 'nutrition', 'goals'].includes(s.name))) {
    await screen.open(page)
    await page.addStyleTag({ content: ':root{--fs:1.3}' })
    await expect(page.getByTestId(screen.ready)).toBeVisible()
    await noSideScroll(page)
    expect(await brokenLabels(page), screen.name).toEqual([])
    await shot(page, `${screen.name}-130`)
  }
  await page.goto('/')
  await page.addStyleTag({ content: ':root{--fs:1.3}' })
  await page.getByTestId('task-add').click()
  await page.getByTestId('task-title').fill(LONG_TITLES[1])
  await noSideScroll(page)
  await shot(page, 'task-quick-130')
  await page.getByTestId('task-details').click()
  await page.getByTestId('task-more').click()
  await expect(page.getByTestId('task-save')).toBeVisible()
  await shot(page, 'task-editor-130')
})
