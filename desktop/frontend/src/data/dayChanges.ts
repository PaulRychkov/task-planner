import { daysBetween, dayShort, minutesToTime } from '../lib/dates'
import type { Occurrence, Task } from '../types'

const DAY_CHANGE_SOURCE = 'day_change'

export const isDayCopy = (task: Task): boolean => task.source === DAY_CHANGE_SOURCE && !!task.external_id

export const visibleTasks = (tasks: Task[]): Task[] => tasks.filter((task) => !isDayCopy(task))

export const counted = (occurrence: Occurrence): boolean => !occurrence.moved_note

const inForce = (task: Task): boolean => isDayCopy(task) && task.is_active && task.progress !== 'cancelled'

const ruleIdOf = (copy: Task): string => copy.external_id!.split(':')[0]

function movedNote(date: string, today: string): string {
  const ahead = daysBetween(today, date)
  const day = ahead === 0 ? 'сегодня' : ahead === 1 ? 'завтра' : dayShort(date)
  return `перенесено на ${day}`
}

function dayChangeOf(occurrence: Occurrence, rule: Task | undefined, today: string): NonNullable<Occurrence['day_change']> {
  const word = occurrence.date === today ? 'только сегодня' : 'только в этот день'
  const usual = rule?.start_time_minutes
  const note = usual == null || rule!.all_day ? word : `${word}, обычно ${minutesToTime(usual)}`
  return { word, note }
}

export function applyDayChanges(list: Occurrence[], tasks: Task[], today: string): Occurrence[] {
  const known = new Map<string, Task>()
  for (const task of tasks) known.set(task.id, task)
  for (const o of list) if (o.task) known.set(o.task.id, o.task)
  const all = [...known.values()]
  if (!all.some(isDayCopy)) return list
  const copies = new Map(all.filter(inForce).map((task) => [task.external_id!, task]))
  const placed = new Map(list.filter((o) => o.status !== 'rescheduled').map((o) => [o.task_id, o.date]))
  return list.flatMap((o) => {
    if (o.task && isDayCopy(o.task)) return [{ ...o, day_change: dayChangeOf(o, known.get(ruleIdOf(o.task)), today) }]
    const copy = o.status === 'skipped' ? copies.get(`${o.task_id}:${o.date}`) : undefined
    if (!copy) return [o]
    const date = placed.get(copy.id) ?? copy.start_date
    return date === o.date ? [] : [{ ...o, moved_note: movedNote(date, today) }]
  })
}
