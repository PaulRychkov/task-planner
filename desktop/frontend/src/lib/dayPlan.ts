import type { Occurrence } from '../types'
import { byDayOrder, durationOf, goalMinutes, isBlock, isGoal, isOpen, isTimed, overdueOf, startOf } from './occurrences'

export type Moment = 'past' | 'now' | 'later'

export interface ScheduleItem {
  occurrence: Occurrence
  start: number
  end: number
  moment: Moment
  block: boolean
}

export interface GoalItem {
  occurrence: Occurrence
  done: number
  target: number
}

export interface DayPlan {
  overdue: Occurrence[]
  schedule: ScheduleItem[]
  goals: GoalItem[]
  tasks: Occurrence[]
  current: ScheduleItem | null
  next: ScheduleItem | null
  effort: { done: number; target: number }
}

function momentOf(start: number, end: number, now: number | null): Moment {
  if (now === null) return 'later'
  if (now < start) return 'later'
  return now < end ? 'now' : 'past'
}

function scheduled(o: Occurrence, now: number | null): ScheduleItem {
  const start = startOf(o)!
  const end = start + durationOf(o)
  return { occurrence: o, start, end, moment: momentOf(start, end, now), block: isBlock(o) }
}

export function planDay(list: Occurrence[], date: string, now: number | null): DayPlan {
  const day = list.filter((o) => o.date === date && o.status !== 'rescheduled').sort(byDayOrder)
  const schedule = day.filter(isTimed).map((o) => scheduled(o, now))
  const goals = day
    .filter(isGoal)
    .map((o) => ({ occurrence: o, done: Math.max(0, o.progress_minutes), target: goalMinutes(o) }))
    .sort((a, b) => Number(!isOpen(a.occurrence)) - Number(!isOpen(b.occurrence)))
  const tasks = day.filter((o) => !isTimed(o) && !isGoal(o))
  const current = schedule.filter((s) => s.block && s.moment === 'now').sort((a, b) => b.start - a.start)[0] ?? null
  const next = now === null ? null : (schedule.find((s) => s.start > now && isOpen(s.occurrence)) ?? null)
  const effort = goals
    .filter((g) => g.occurrence.status !== 'skipped')
    .reduce((sum, g) => ({ done: sum.done + Math.min(g.done, g.target), target: sum.target + g.target }), { done: 0, target: 0 })
  return {
    overdue: overdueOf(list, date).sort((a, b) => a.date.localeCompare(b.date) || byDayOrder(a, b)),
    schedule,
    goals,
    tasks,
    current,
    next,
    effort,
  }
}
