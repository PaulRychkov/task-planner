import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { day, isPhone, noSideScroll, openPlan, openSection, program, resetServer, save, shot, startWorkout } from './helpers'

test.beforeEach(async ({ request }) => {
  await resetServer(request)
})

const pg = (name: string, sets: number) => ({ name, sets, exercises: [] })

const split = {
  title: 'Сплит на 4 дня',
  type: 'strength',
  active: true,
  schedule: { mode: 'cycle' },
  days: [
    { title: 'День 1: грудь, передние дельты, бицепс бедра', groups: [pg('Грудь', 6), pg('Передние дельты', 2), pg('Бицепс бедра', 4)] },
    { title: 'День 2: спина, средние дельты, икры', groups: [pg('Спина', 7), pg('Средние дельты', 5), pg('Икры', 5)] },
    {
      title: 'День 3: трицепс, предплечья, бок',
      groups: [pg('Трицепс', 6), pg('Кисть', 3), pg('Бок', 4), pg('Пронация', 3), pg('Пальцы', 3), pg('Разгибатели кисти', 3)],
    },
    { title: 'День 4: бицепс, квадрицепс, задние дельты', groups: [pg('Бицепс', 6), pg('Квадрицепс', 6), pg('Задние дельты', 3)] },
  ],
}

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
    const name = i === 1 ? 'Грудь' : 'Спина'
    const data = { title: `Тренировка ${i}`, type: 'strength', status: 'confirmed', groups: [{ name, order: 1, sets: 5, exercises: [] }] }
    await save(request, 'workout', data, day(-i), `${day(-i)}T05:00:00Z`)
  }
}

async function openSport(page: Page): Promise<void> {
  await page.goto('/')
  await openSection(page, 'sport')
  await expect(page.getByTestId('sport-view')).toBeVisible()
}

test('the card of today lists the exercises with their sets and weights and folds a long plan', async ({ page, request }) => {
  const names = ['Жим лёжа', 'Жим под углом', 'Сведения', 'Отжимания', 'Жим гантелей', 'Пуловер', 'Французский жим', 'Разгибания', 'Жим узким хватом', 'Кроссовер', 'Бабочка', 'Брусья']
  const exercises = names.map((name, index) => ({ name, sets: 3, reps: '8', weight: index === 0 ? 65 : 0 }))
  await save(request, 'program', { ...program, days: [{ title: 'Грудь', groups: [{ name: 'Грудь', sets: 36, exercises }] }] })
  await openSport(page)
  const listed = page.getByTestId('planned-card').getByTestId('planned-exercise')
  await expect(listed).toHaveCount(8)
  await expect(listed.first()).toContainText('Жим лёжа')
  await expect(listed.first()).toContainText('3 × 8 · 65 кг')
  await page.getByTestId('exercises-more').click()
  await expect(listed).toHaveCount(12)
  await expect(page.getByTestId('exercises-more')).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'sport-exercises')
})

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

test('a long day name stays short on the card of the day and the lists below it are folded', async ({ page, request }) => {
  await save(request, 'program', split)
  await openSport(page)
  const planned = page.getByTestId('planned-card')
  await expect(planned.getByRole('heading')).toHaveText('День 1')
  await expect(planned).toContainText('Бицепс бедра')
  await expect(planned).toContainText('12 подходов')
  if (isPhone(page)) {
    await expect(planned.getByTestId('workout-record')).toHaveCount(0)
    const record = (await page.getByTestId('workout-record').boundingBox())!
    const bar = (await page.getByTestId('bottom-sport').boundingBox())!
    expect(record.height).toBeGreaterThanOrEqual(44)
    expect(record.y + record.height).toBeLessThanOrEqual(bar.y)
  }
  const upcoming = page.getByTestId('sport-upcoming').getByTestId('upcoming-day')
  await expect(upcoming).toHaveCount(3)
  await expect(upcoming.first()).toContainText('День 2')
  await page.getByTestId('upcoming-more').click()
  expect(await upcoming.count()).toBeGreaterThan(3)
  const volume = page.getByTestId('sport-volume').getByTestId('volume-row')
  await expect(volume).toHaveCount(6)
  await page.getByTestId('volume-more').click()
  expect(await volume.count()).toBeGreaterThan(6)
  await noSideScroll(page)
  await shot(page, 'sport-split')
})

test('the editor shows a short title, folds the details and returns a skipped group in one tap', async ({ page, request }) => {
  await save(request, 'program', split)
  await openSport(page)
  await startWorkout(page)
  const editor = page.getByTestId('workout-editor')
  await expect(editor.getByRole('heading').first()).not.toContainText('бицепс бедра')
  const details = editor.getByTestId('workout-details')
  await expect(details).toContainText('День 1: грудь, передние дельты, бицепс бедра')
  await expect(details).toContainText('12 подходов')
  await expect(editor.getByTestId('workout-title')).toHaveCount(0)
  await details.click()
  await editor.getByTestId('workout-title').fill('Грудь и бицепс')
  await expect(details).toContainText('Грудь и бицепс')
  await editor.getByRole('button', { name: 'Действия: Передние дельты' }).click()
  await page.getByRole('menuitem', { name: 'Не делал' }).click()
  const skipped = editor.getByTestId('group-card').nth(1)
  await expect(skipped).toContainText('пропущена')
  await expect(details).toContainText('10 подходов')
  await skipped.getByTestId('group-restore').click()
  await expect(skipped).not.toContainText('пропущена')
  await expect(skipped).toContainText('2 подхода')
  await shot(page, 'workout-editor-split')
})

test('sets are listed one per line and the last one can be removed', async ({ page, request }) => {
  await seedBiceps(request)
  await openSport(page)
  await page.getByTestId('sport-today').getByTestId('workout-card').getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  await editor.getByRole('button', { name: 'Вес для каждого подхода' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(3)
  await editor.getByRole('button', { name: 'Убрать последний' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(2)
  await editor.getByRole('button', { name: 'Добавить подход' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(3)
  await expect(editor.getByLabel('Подход 3, вес', { exact: true })).toHaveValue('14')
})

test('on a narrow phone nothing of the workout editor sticks out of the screen', async ({ page, request }) => {
  test.skip(!isPhone(page), 'phone only')
  await page.setViewportSize({ width: 360, height: 800 })
  await save(request, 'program', split)
  await seedBiceps(request)
  await openSport(page)
  await page.getByTestId('sport-today').getByTestId('workout-card').getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  await editor.getByRole('button', { name: 'Вес для каждого подхода' }).click()
  await expect(editor.getByTestId('set-row')).toHaveCount(3)
  const outside = () =>
    page.evaluate(() => {
      const root = document.querySelector('[data-testid=workout-editor]')!
      return Array.from(root.querySelectorAll<HTMLElement>('*')).filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).length
    })
  expect(await outside()).toBe(0)
  await editor.getByRole('button', { name: 'Одним средним весом' }).click()
  expect(await outside()).toBe(0)
  await shot(page, 'workout-editor-360')
})

test('the program editor shows the whole name of a day', async ({ page, request }) => {
  await save(request, 'program', split)
  await openSport(page)
  await page.getByTestId('open-program').click()
  await expect(page.getByTestId('program-day-row').first()).toContainText('День 1')
  await page.getByTestId('program-edit').click()
  const title = page.getByTestId('program-editor').getByTestId('program-day-title').first()
  await expect(title).toHaveValue('День 1: грудь, передние дельты, бицепс бедра')
  expect(await title.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true)
  await noSideScroll(page)
  await shot(page, 'program-editor-split')
})

test('in the calendar the planned workout has a button as wide as the card', async ({ page, request }) => {
  await save(request, 'program', split)
  await page.goto('/')
  await openPlan(page, 'calendar')
  await page.getByTestId(`cell-${day()}`).click()
  const card = page.getByTestId('day-records').getByTestId('planned-card')
  await expect(card).toContainText('День 1')
  const frame = await card.boundingBox()
  const button = await card.getByTestId('planned-done').boundingBox()
  expect(button!.width).toBeGreaterThan(frame!.width - 40)
  if (isPhone(page)) expect(button!.height).toBeGreaterThanOrEqual(44)
  await noSideScroll(page)
  await shot(page, 'calendar-planned')
})

const told = {
  title: 'Грудь и спина',
  type: 'strength',
  status: 'confirmed',
  groups: [
    {
      name: 'Грудь',
      order: 1,
      sets: 0,
      exercises: [
        {
          name: 'Жим штанги лёжа',
          sets: 5,
          note: 'с паузой',
          by_set: [
            { weight: 60, reps: 10, kind: 'warmup' },
            { weight: 80, reps: 8 },
            { weight: 100, reps: 5, kind: 'max' },
          ],
        },
        { name: 'Сведение рук в тренажёре', sets: 0 },
      ],
    },
    { name: 'Спина', order: 2, sets: 0, note: 'спина устала', exercises: [] },
  ],
}

async function workoutData(request: APIRequestContext, id: string): Promise<{ groups: { sets: number }[] }> {
  const res = await request.get(`/api/v1/records/workout/${id}`)
  expect(res.ok(), await res.text()).toBeTruthy()
  return (await res.json()).data
}

test('what was told is shown set by set and survives a manual save', async ({ page, request }) => {
  const id = await save(request, 'workout', told, day(), `${day()}T05:00:00Z`)
  const before = await workoutData(request, id)
  await openSport(page)
  const card = page.getByTestId('sport-today').getByTestId('workout-card')
  await expect(card).toContainText('Жим штанги лёжа: 60×10 разм. · 80×8 · 100×5 макс. · остальные подходы не записаны (всего 5)')
  await expect(card).toContainText('с паузой')
  await expect(card).toContainText('спина устала')
  await expect(card).toContainText('не меньше 4 подходов')
  await expect(card).not.toContainText(/(^|\D)0 подходов/)
  await expect(page.getByTestId('week-summary')).toContainText('4+')
  await noSideScroll(page)
  await shot(page, 'sport-told')

  await page.getByTestId('open-weights').click()
  const weights = page.getByTestId('exercises-page')
  await expect(weights.getByTestId('exercise-weight')).toHaveCount(1)
  await expect(weights.getByTestId('exercise-weight')).toContainText('80 кг × 8')
  await expect(weights.getByTestId('exercise-weight')).toContainText('лучший 100 кг')
  await weights.getByTestId('page-close').click()

  await card.getByRole('button').first().click()
  const editor = page.getByTestId('workout-editor')
  await expect(editor.getByTestId('group-card').first()).toContainText('не меньше 4 подходов, разминочных 1')
  await expect(editor.getByTestId('exercise-summary')).toContainText('100×5 макс.')
  await expect(editor.getByTestId('exercise-note')).toHaveText('с паузой')
  await expect(editor.getByRole('button', { name: 'Одним средним весом' })).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'workout-editor-told')
  await editor.getByTestId('workout-save').click()
  await expect(editor).toHaveCount(0)
  expect((await workoutData(request, id)).groups).toEqual(before.groups)
})

test('a group added by hand keeps an unknown number of sets', async ({ page, request }) => {
  await openSport(page)
  await startWorkout(page)
  const editor = page.getByTestId('workout-editor')
  await editor.getByTestId('group-add').click()
  await page.getByTestId('group-option').first().click()
  await expect(editor.getByTestId('group-card')).toContainText('число подходов не записано')
  await editor.getByTestId('workout-save').click()
  const card = page.getByTestId('sport-today').getByTestId('workout-card')
  await expect(card).toHaveCount(1)
  await expect(card).not.toContainText('подход')
  const res = await request.get('/api/v1/records/workout')
  expect((await res.json())[0].data.groups[0].sets).toBe(0)
})

test('a set of an unknown kind is refused', async ({ request }) => {
  const exercise = { name: 'Жим', by_set: [{ weight: 80, reps: 8, kind: 'drop' }] }
  const res = await request.post('/api/v1/records/workout', { data: { data: { groups: [{ name: 'Грудь', exercises: [exercise] }] } } })
  expect(res.status()).toBe(400)
})
