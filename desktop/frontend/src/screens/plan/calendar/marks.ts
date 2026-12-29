import { counted } from '../../../data/dayChanges'
import { dayMonth, weekdayFull } from '../../../lib/dates'
import { count } from '../../../lib/format'
import { isOpen, isRoutine } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import type { DaySummary } from '../../../wellness'

export type DayMark = 'open' | 'closed' | 'none'

export const notable = (items: Occurrence[]): Occurrence[] => items.filter((o) => !isRoutine(o))

export function dayMark(items: Occurrence[], summary?: DaySummary): DayMark {
  const marked = notable(items).filter(counted)
  if (marked.some(isOpen)) return 'open'
  return marked.length > 0 || (summary?.workouts.length ?? 0) > 0 ? 'closed' : 'none'
}

export function dayLabel(date: string, items: Occurrence[]): string {
  const tasks = items.filter(counted)
  const open = tasks.filter(isOpen).length
  const state = tasks.length === 0 ? 'задач нет' : `${count(tasks.length, 'задача', 'задачи', 'задач')}, не выполнено ${open}`
  return `${weekdayFull(date)}, ${dayMonth(date)}: ${state}`
}
