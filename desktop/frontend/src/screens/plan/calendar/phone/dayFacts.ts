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
}

export interface WorkoutFacts {
  state: 'done' | 'skipped' | 'planned' | 'none'
  text: string
  short: string
}

export interface FoodFacts {
  eaten: boolean
  text: string
  short: string
}

export interface DayFacts {
  tasks: Occurrence[]
  goals: GoalFacts | null
  workout: WorkoutFacts | null
  food: FoodFacts | null
  pending: boolean
}

const firstWord = (title: string): string => {
  const { text, label } = splitLabel(title)
  return capital((text || label || title).split(/[,+·]/)[0].trim())
}

const onlyNumbered = (title: string): boolean => /^день\s*\d+$/i.test(title.trim())

function goalFacts(items: Occurrence[]): GoalFacts | null {
  const goals = items.filter((o) => isGoal(o) && counted(o))
  if (goals.length === 0) return null
  const total = goals.filter((o) => o.status !== 'skipped').reduce((sum, o) => sum + goalMinutes(o), 0)
  const done = goals.every((o) => !isOpen(o))
  return {
    items: goals,
    text: done ? 'Цели по времени: выполнены' : `Цели по времени: ${duration(total)}`,
    brief: done ? 'Цели: выполнены' : `Цели: ${duration(total)}`,
    short: done ? 'Цели ✓' : duration(total),
  }
}

export function workoutFacts(date: string, today: string, summary?: DaySummary): WorkoutFacts | null {
  const recorded = summary?.workouts ?? []
  const done = recorded.filter((w) => w.status !== 'skipped')
  if (done.length > 0) return { state: 'done', text: done.map((w) => w.title).join(', '), short: firstWord(done[0].title) }
  if (recorded.length > 0) return { state: 'skipped', text: `Пропущена: ${recorded[0].title}`, short: firstWord(recorded[0].title) }
  const planned = summary?.planned?.[0]
  if (planned) {
    const names = planned.groups.map((g) => g.name.toLowerCase()).join(', ')
    const text = onlyNumbered(planned.title) && names ? `${planned.title}: ${names}` : planned.title
    return { state: 'planned', text, short: firstWord(planned.title) }
  }
  return date <= today ? { state: 'none', text: 'Тренировки нет', short: '' } : null
}

function foodFacts(date: string, today: string, summary?: DaySummary): FoodFacts | null {
  if (summary && summary.meals > 0) return { eaten: true, text: `Еда: ${num(summary.kcal)}\u00a0ккал`, short: `${num(summary.kcal)}\u00a0ккал` }
  return date <= today ? { eaten: false, text: 'Еда не записана', short: '' } : null
}

export function dayFacts(date: string, today: string, items: Occurrence[], summary: DaySummary | undefined, summarised: boolean, features: FeatureSwitches): DayFacts {
  const tasks = items.filter((o) => !isTimed(o) && !isGoal(o)).sort((a, b) => Number(!isOpen(a)) - Number(!isOpen(b)))
  const records = features.on('sport.calendar') || features.on('nutrition.calendar')
  return {
    tasks,
    pending: !summarised && records,
    goals: goalFacts(items),
    workout: summarised && features.on('sport.calendar') ? workoutFacts(date, today, summary) : null,
    food: summarised && features.on('nutrition.calendar') ? foodFacts(date, today, summary) : null,
  }
}
