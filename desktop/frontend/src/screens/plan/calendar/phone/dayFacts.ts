import { capital, splitLabel } from '../../../../components/wellness/blocks'
import type { FeatureSwitches } from '../../../../features'
import { counted } from '../../../../data/dayChanges'
import { duration } from '../../../../lib/format'
import { goalMinutes, isGoal, isOpen, isTimed } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { num, type DaySummary } from '../../../../wellness'

export interface GoalFacts {
  items: Occurrence[]
  text: string
  brief: string
  short: string
  tiny: string
}

export interface WorkoutFacts {
  state: 'done' | 'skipped' | 'planned'
  text: string
  short: string
}

export interface FoodFacts {
  text: string
  short: string
  tiny: string
}

export interface DayFacts {
  tasks: Occurrence[]
  goals: GoalFacts | null
  workout: WorkoutFacts | null
  food: FoodFacts | null
}

const firstWord = (title: string): string => {
  const { text, label } = splitLabel(title)
  return capital((text || label || title).split(/[,+·]| и /)[0].trim())
}

const onlyNumbered = (title: string): boolean => /^день\s*\d+$/i.test(title.trim())

function goalFacts(items: Occurrence[]): GoalFacts | null {
  const goals = items.filter((o) => isGoal(o) && counted(o))
  if (goals.length === 0) return null
  const total = goals.filter((o) => o.status !== 'skipped').reduce((sum, o) => sum + goalMinutes(o), 0)
  const done = goals.every((o) => !isOpen(o))
  return {
    items: goals,
    text: done ? 'Цели на день: выполнены' : `Цели на день: ${duration(total)}`,
    brief: done ? 'Цели: выполнены' : `Цели: ${duration(total)}`,
    short: done ? 'Цели ✓' : duration(total),
    tiny: done ? '✓' : duration(total).replace(/(ч \d+) мин$/, '$1'),
  }
}

export function workoutFacts(summary?: DaySummary): WorkoutFacts | null {
  const recorded = summary?.workouts ?? []
  const done = recorded.filter((w) => w.status !== 'skipped')
  if (done.length > 0) return { state: 'done', text: done.map((w) => w.title).join(', '), short: firstWord(done[0].title) }
  if (recorded.length > 0) return { state: 'skipped', text: `Пропущена: ${recorded[0].title}`, short: firstWord(recorded[0].title) }
  const planned = summary?.planned?.[0]
  if (!planned) return null
  const names = planned.groups.map((g) => g.name.toLowerCase()).join(', ')
  const text = onlyNumbered(planned.title) && names ? `${planned.title}: ${names}` : planned.title
  return { state: 'planned', text, short: firstWord(planned.title) }
}

export function foodFacts(summary?: DaySummary): FoodFacts | null {
  if (!summary || summary.meals === 0) return null
  return { text: `Еда: ${num(summary.kcal)}\u00a0ккал`, short: `${num(summary.kcal)}\u00a0ккал`, tiny: num(summary.kcal) }
}

export function dayFacts(items: Occurrence[], summary: DaySummary | undefined, summarised: boolean, features: FeatureSwitches): DayFacts {
  const tasks = items.filter((o) => !isTimed(o) && !isGoal(o)).sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)))
  return {
    tasks,
    goals: goalFacts(items),
    workout: summarised && features.on('sport.calendar') ? workoutFacts(summary) : null,
    food: summarised && features.on('nutrition.calendar') ? foodFacts(summary) : null,
  }
}
