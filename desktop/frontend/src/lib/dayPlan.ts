import type { Occurrence } from '../types'
import { byDayOrder, isOpen, isTimed, overdueOf } from './occurrences'

export type Moment = 'past' | 'now' | 'later'

export interface ScheduleItem {
  occurrence: Occurrence
  start: number
  end: number
  moment: Moment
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
  total: number
  done: number
}

export const effortOf = (o: Occurrence): number => (!isTimed(o) && (o.task?.effort_minutes ?? 0) > 0 ? o.task!.effort_minutes! : 0)

function momentOf(start: number, end: number, now: number | null): Moment {
  if (now === null) return 'later'
  if (now < start) return 'later'
  return now < end ? 'now' : 'past'
}

function scheduled(o: Occurrence, now: number | null): ScheduleItem {
  const start = o.task!.start_time_minutes!
  const end = start + Math.max(0, o.task?.estimated_duration_minutes ?? 0)
  return { occurrence: o, start, end, moment: momentOf(start, end, now) }
}

export function planDay(list: Occurrence[], today: string, now: number | null): DayPlan {
  const day = list.filter((o) => o.date === today && o.status !== 'rescheduled').sort(byDayOrder)
  const counted = day.filter((o) => o.status !== 'skipped')
  const schedule = day.filter(isTimed).map((o) => scheduled(o, now))
  const goals = day
    .filter((o) => effortOf(o) > 0)
    .map((o) => ({ occurrence: o, done: Math.max(0, o.progress_minutes), target: effortOf(o) }))
    .sort((a, b) => Number(!isOpen(a.occurrence)) - Number(!isOpen(b.occurrence)))
  const tasks = day.filter((o) => !isTimed(o) && effortOf(o) === 0)
  const current = schedule.filter((s) => s.moment === 'now').sort((a, b) => b.start - a.start)[0] ?? null
  const next = now === null ? null : (schedule.find((s) => s.start > now && isOpen(s.occurrence)) ?? null)
  const effort = goals
    .filter((g) => g.occurrence.status !== 'skipped')
    .reduce((sum, g) => ({ done: sum.done + Math.min(g.done, g.target), target: sum.target + g.target }), { done: 0, target: 0 })
  return {
    overdue: overdueOf(list, today).sort((a, b) => a.date.localeCompare(b.date) || byDayOrder(a, b)),
    schedule,
    goals,
    tasks,
    current,
    next,
    effort,
    total: counted.length,
    done: counted.filter((o) => o.status === 'completed').length,
  }
}
