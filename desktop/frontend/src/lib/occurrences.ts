import type { Occurrence, Task } from '../types'
import { minutesToTime } from './dates'

export const isOpen = (o: Occurrence): boolean => o.status === 'pending' || o.status === 'missed'

export const carriesOver = (o: Occurrence): boolean => !o.task || o.task.recurrence_kind === 'once'

export const isPastOpen = (o: Occurrence, today: string): boolean => o.date < today && isOpen(o)

export const isOverdue = (o: Occurrence, today: string): boolean => isPastOpen(o, today) && carriesOver(o)

export const overdueOf = (list: Occurrence[], today: string): Occurrence[] => list.filter((o) => isOverdue(o, today))

const ROUTINE_KINDS = new Set(['daily', 'weekdays', 'weekends', 'days_of_week', 'every_n_days'])

export const isRoutineTask = (task: Task): boolean => ROUTINE_KINDS.has(task.recurrence_kind)

export const isRoutine = (o: Occurrence): boolean => !!o.task && isRoutineTask(o.task)

export const taskIsTimed = (task: Task): boolean => task.start_time_minutes != null && !task.all_day

export const taskIsGoal = (task: Task): boolean => !taskIsTimed(task) && (task.effort_minutes ?? 0) > 0

export const isTimed = (o: Occurrence): boolean => !!o.task && taskIsTimed(o.task)

export const startOf = (o: Occurrence): number | null => (isTimed(o) ? o.task!.start_time_minutes! : null)

export const durationOf = (o: Occurrence): number => Math.max(0, o.task?.estimated_duration_minutes ?? 0)

export const isBlock = (o: Occurrence): boolean => isTimed(o) && durationOf(o) > 0

export const isGoal = (o: Occurrence): boolean => !!o.task && taskIsGoal(o.task)

export const goalMinutes = (o: Occurrence): number => (isGoal(o) ? o.task!.effort_minutes! : 0)

export function taskRange(task: Task): string {
  if (!taskIsTimed(task)) return ''
  const start = task.start_time_minutes!
  const length = Math.max(0, task.estimated_duration_minutes ?? 0)
  return length > 0 ? `${minutesToTime(start)}–${minutesToTime(start + length)}` : minutesToTime(start)
}

export const timeRange = (o: Occurrence): string => (o.task ? taskRange(o.task) : '')

export const timeLabel = (o: Occurrence): string => (isTimed(o) ? minutesToTime(o.task!.start_time_minutes!) : '')

export const titleOf = (o: Occurrence): string => o.task?.title ?? 'Без названия'

export function topicLabel(task: Task | null | undefined): string | undefined {
  const name = task?.topic?.name?.trim()
  if (!name || name.toLowerCase() === task?.title.trim().toLowerCase()) return undefined
  return name
}

export const aboutOf = (o: Occurrence): string | undefined => [o.day_change?.note, topicLabel(o.task)].filter(Boolean).join(' · ') || undefined

export function byDayOrder(a: Occurrence, b: Occurrence): number {
  const ta = startOf(a) ?? 24 * 60
  const tb = startOf(b) ?? 24 * 60
  return ta - tb || titleOf(a).localeCompare(titleOf(b), 'ru')
}

export function groupByDate(list: Occurrence[]): Map<string, Occurrence[]> {
  const map = new Map<string, Occurrence[]>()
  for (const o of list) map.set(o.date, [...(map.get(o.date) ?? []), o])
  for (const items of map.values()) items.sort(byDayOrder)
  return map
}

export function canPostpone(task: Task | null | undefined): boolean {
  return !!task && task.reschedulable
}

export const canPostponeOccurrence = (o: Occurrence): boolean => isOpen(o) && canPostpone(o.task)

export function distinctTasks(list: Occurrence[]): Task[] {
  const byId = new Map<string, Task>()
  for (const o of list) if (o.task) byId.set(o.task.id, o.task)
  return [...byId.values()]
}
