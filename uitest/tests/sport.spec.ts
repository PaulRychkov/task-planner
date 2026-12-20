import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { day, noSideScroll, openPlan, openSection, program, resetServer, save, shot, startWorkout } from './helpers'

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

const biceps = {
  title: 'Бицепс',
  type: 'strength',
  status: 'confirmed',
  groups: [{ name: 'Бицепс', order: 1, planned_sets: 6, sets: 6, exercises: [{ name: 'Молотки', sets: 3, weight: 14, reps: 12 }] }],
}

async function seedBiceps(request: APIRequestContext): Promise<void> {
  await save(request, 'workout', biceps, day(), `${day()}T05:00:00Z`)
}

async function seedHistory(request: APIRequestContext, count: number): Promise<void> {
  for (let i = 1; i <= count; i++) {
    const group = i === 1 ? 'Грудь' : 'Спина'
    const data = { title: `Тренировка ${i}`, type: 'strength', status: 'confirmed', groups: [{ name: group, order: 1, sets: 5, exercises: [] }] }
    await save(request, 'workout', data, day(-i), `${day(-i)}T05:00:00Z`)
  }
}

async function openSport(page: Page): Promise<void> {
  await page.goto('/')
  await openSection(page, 'sport')
  await expect(page.getByTestId('sport-view')).toBeVisible()
}

test('with a program the screen shows what to do today and records it in one editor', async ({ page, request }) => {
  await save(request, 'program', program)
  await openSport(page)
  const planned = page.getByTestId('planned-card')
  await expect(planned).toContainText('Грудь')
  await expect(planned).toContainText('10 подходов')
  await expect(page.getByTestId('sport-upcoming').getByTestId('upcoming-day').first()).toContainText('Спина')
  await noSideScroll(page)
  await shot(page, 'sport-planned')

  await startWorkout(page)
  const editor = page.getByTestId('workout-editor')
  await expect(editor.getByTestId('group-card').first()).toContainText('Грудь')
  await expect(editor.getByTestId('group-card').first()).toContainText('6 подходов')
  await shot(page, 'workout-editor')
  await editor.getByTestId('workout-save').click()
  await expect(editor).toHaveCount(0)

  const today = page.getByTestId('sport-today')
  await expect(today.getByTestId('workout-card')).toContainText('Грудь')
  await expect(today.getByTestId('workout-card')).toContainText('10 подходов')
  await expect(page.getByTestId('sport-history').getByTestId('workout-card')).toHaveCount(1)
  await expect(page.getByTestId('sport-volume')).toContainText('Грудь')
  await noSideScroll(page)
  await shot(page, 'sport-recorded')

  await page.getByTestId('open-program').click()
  await expect(page.getByTestId('program-card')).toContainText('Квадрицепс')
  await shot(page, 'sport-program')
  await page.getByTestId('programs-page').getByTestId('page-close').click()

  await openPlan(page, 'calendar')
  await expect(page.getByTestId(`cell-${day()}`)).toHaveAttribute('data-state', 'closed')
  await expect(page.getByTestId(`cell-${day(1)}`)).toHaveAttribute('data-state', 'open')
  await page.getByTestId(`cell-${day()}`).click()
  await expect(page.getByTestId('day-records').getByTestId('workout-card')).toContainText('Грудь')
  await noSideScroll(page)
  await shot(page, 'calendar-day')
})

test('the stated number of sets stays when only some exercises are named', async ({ page, request }) => {
  await seedBiceps(request)
  await openSport(page)
  const card = page.getByTestId('sport-today').getByTestId('workout-card')
  await expect(card).toContainText('6 подходов')
  await card.getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  const group = editor.getByTestId('group-card')
  await expect(group).toContainText('6 подходов')
  await group.getByTestId('exercise-add').click()
  const sheet = page.getByTestId('add-exercise-sheet')
  await sheet.getByPlaceholder('Своё упражнение').fill('Паук')
  await sheet.getByRole('button', { name: 'Добавить' }).click()
  await sheet.getByTestId('sheet-close').click()
  await expect(group).toContainText('6 подходов')
  await group.getByLabel('Убрать упражнение').first().click()
  await expect(group).toContainText('3 подхода')
})

test('weight and reps are set with steppers and the previous result is next to them', async ({ page, request }) => {
  await seedBiceps(request)
  await openSport(page)
  await page.getByTestId('sport-today').getByTestId('workout-card').getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  await expect(editor.getByTestId('exercise-last')).toContainText('14 кг × 12')
  await editor.getByRole('button', { name: 'Молотки, вес: больше' }).click()
  await expect(editor.getByLabel('Молотки, вес', { exact: true })).toHaveValue('16,5')
  await editor.getByRole('button', { name: 'Как в прошлый раз' }).click()
  await expect(editor.getByLabel('Молотки, вес', { exact: true })).toHaveValue('14')
  await editor.getByRole('button', { name: 'Вес для каждого подхода' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(3)
  await noSideScroll(page)
  await shot(page, 'workout-sets')
  await editor.getByRole('button', { name: 'Одним средним весом' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(0)
})

test('a group can be skipped and the sets of the day follow', async ({ page, request }) => {
  await save(request, 'program', program)
  await openSport(page)
  await startWorkout(page)
  const editor = page.getByTestId('workout-editor')
  await editor.getByRole('button', { name: 'Действия: Грудь' }).click()
  await page.getByRole('menuitem', { name: 'Не делал' }).click()
  await expect(editor.getByTestId('group-card').first()).toContainText('пропущена')
  await editor.getByTestId('workout-save').click()
  await expect(page.getByTestId('sport-today').getByTestId('workout-card')).toContainText('4 подхода')
})

test('a workout can be deleted only after confirmation and unsaved changes are not lost silently', async ({ page, request }) => {
  await seedBiceps(request)
  await openSport(page)
  await page.getByTestId('sport-today').getByTestId('workout-card').getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  await editor.getByRole('button', { name: 'Молотки, подходы: больше' }).click()
  await page.getByTestId('page-close').click()
  await expect(page.getByTestId('dirty-dialog')).toBeVisible()
  await page.getByTestId('dirty-keep').click()
  await expect(editor).toBeVisible()
  await editor.getByTestId('workout-delete').click()
  await page.getByTestId('delete-cancel').click()
  await expect(editor).toBeVisible()
  await editor.getByTestId('workout-delete').click()
  await page.getByTestId('delete-confirm').click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByTestId('sport-history').getByTestId('history-empty')).toBeVisible()
})

test('without a program the screen says so and still lets record a workout', async ({ page }) => {
  await openSport(page)
  await expect(page.getByTestId('sport-no-program')).toContainText('Программы пока нет')
  await expect(page.getByTestId('history-empty')).toContainText('Тренировок пока нет')
  await expect(page.getByTestId('sport-volume')).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'sport-empty')
  await startWorkout(page)
  await expect(page.getByTestId('groups-empty')).toBeVisible()
  await page.getByTestId('group-add').click()
  await page.getByTestId('group-option').first().click()
  await expect(page.getByTestId('group-card')).toHaveCount(1)
})

test('the history is shown by pages and can be narrowed to a muscle group', async ({ page, request }) => {
  await seedHistory(request, 22)
  await openSport(page)
  const history = page.getByTestId('sport-history')
  await expect(history.getByTestId('workout-card')).toHaveCount(20)
  await history.getByTestId('history-more').click()
  await expect(history.getByTestId('workout-card')).toHaveCount(22)
  await expect(history.getByTestId('history-more')).toHaveCount(0)
  await history.getByTestId('history-group').selectOption('Грудь')
  await expect(history.getByTestId('workout-card')).toHaveCount(1)
  await history.getByTestId('history-group').selectOption('Спина')
  await expect(history.getByTestId('workout-card')).toHaveCount(21)
})

test('working weights are listed by muscle group', async ({ page, request }) => {
  await seedBiceps(request)
  await openSport(page)
  await page.getByTestId('open-weights').click()
  const weights = page.getByTestId('exercises-page')
  await expect(weights.getByTestId('exercise-weight')).toContainText('Молотки')
  await expect(weights.getByTestId('exercise-weight')).toContainText('14 кг × 12')
  await shot(page, 'sport-weights')
})

test('the program is edited as a page: days, groups and sets', async ({ page, request }) => {
  await save(request, 'program', program)
  await openSport(page)
  await page.getByTestId('open-program').click()
  await page.getByTestId('program-edit').click()
  const editor = page.getByTestId('program-editor')
  await editor.getByTestId('program-title').fill('Новый сплит')
  await editor.getByTestId('program-day').first().getByTestId('program-group').first().click()
  await page.getByTestId('program-group-sheet').getByRole('button', { name: /Подходов за тренировку: больше/ }).click()
  await page.getByTestId('program-group-sheet').getByTestId('sheet-close').click()
  await expect(editor.getByTestId('program-day').first().getByTestId('program-group').first()).toContainText('7 подходов')
  await editor.getByTestId('program-day-add').click()
  await expect(editor.getByTestId('program-day')).toHaveCount(4)
  await shot(page, 'program-editor')
  await editor.getByTestId('program-save').click()
  await expect(editor).toHaveCount(0)
  await expect(page.getByTestId('program-card')).toContainText('Новый сплит')
  await expect(page.getByTestId('program-day-row')).toHaveCount(4)
})

test('a failed load is explained, retried and never shown as an empty screen', async ({ page, request }) => {
  await save(request, 'program', program)
  let fail = true
  await page.route('**/api/v1/sport/summary', (route) => (fail ? route.abort() : route.continue()))
  await openSport(page)
  await expect(page.getByTestId('load-error')).toContainText('Не удалось загрузить')
  await expect(page.getByTestId('sport-no-program')).toHaveCount(0)
  await shot(page, 'sport-error')
  fail = false
  await page.getByTestId('load-error').getByRole('button', { name: 'Повторить' }).click()
  await expect(page.getByTestId('planned-card')).toContainText('Грудь')
})

test('while the summary loads a placeholder is shown instead of an empty state', async ({ page, request }) => {
  await save(request, 'program', program)
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/api/v1/sport/summary', async (route) => {
    await held
    await route.continue()
  })
  await openSport(page)
  await expect(page.getByTestId('skeleton')).toBeVisible()
  await expect(page.getByTestId('sport-no-program')).toHaveCount(0)
  await shot(page, 'sport-loading')
  release()
  await expect(page.getByTestId('planned-card')).toContainText('Грудь')
})
