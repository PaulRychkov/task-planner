import { byDayOrder, carriesOver, isOpen, isRoutineTask, taskIsGoal, taskIsTimed } from '../../../lib/occurrences'
import type { Occurrence, Task } from '../../../types'

export type GroupKey = 'overdue' | 'today' | 'soon' | 'goals' | 'schedule' | 'later' | 'done' | 'off'

export interface TaskItem {
  task: Task
  occurrence?: Occurrence
}

export interface TaskGroup {
  key: GroupKey
  title: string
  items: TaskItem[]
}

const TITLES: Record<GroupKey, string> = {
  overdue: 'Просрочено',
  today: 'Сегодня',
  soon: 'Скоро',
  goals: 'Цели по времени',
  schedule: 'Распорядок',
  later: 'Позже',
  done: 'Завершены',
  off: 'Выключены',
}

const ORDER: GroupKey[] = ['overdue', 'today', 'soon', 'goals', 'schedule', 'later', 'done', 'off']

export interface TaskFilter {
  query: string
  topicIds: Set<string> | null
}

function groupOf(task: Task, occurrence: Occurrence | undefined, today: string): GroupKey {
  if (!task.is_active) return 'off'
  if (task.progress === 'completed' || task.progress === 'cancelled') return 'done'
  if (isRoutineTask(task)) {
    if (taskIsGoal(task)) return 'goals'
    if (taskIsTimed(task)) return 'schedule'
  }
  if (!occurrence) return 'later'
  if (occurrence.date < today) return 'overdue'
  return occurrence.date === today ? 'today' : 'soon'
}

function earliestOpen(occurrences: Occurrence[], today: string): Map<string, Occurrence> {
  const earliest = new Map<string, Occurrence>()
  for (const o of occurrences) {
    if (!isOpen(o) || (o.date < today && !carriesOver(o))) continue
    const known = earliest.get(o.task_id)
    if (!known || o.date < known.date) earliest.set(o.task_id, o)
  }
  return earliest
}

const fold = (text: string): string => text.toLowerCase().replace(/ё/g, 'е')

const matches = (task: Task, filter: TaskFilter): boolean => {
  const text = fold(filter.query.trim())
  if (text && !fold(task.title).includes(text)) return false
  if (filter.topicIds && !(task.topic_id && filter.topicIds.has(task.topic_id))) return false
  return true
}

function compare(a: TaskItem, b: TaskItem): number {
  if (a.occurrence && b.occurrence) return a.occurrence.date.localeCompare(b.occurrence.date) || byDayOrder(a.occurrence, b.occurrence)
  return a.task.title.localeCompare(b.task.title, 'ru')
}

function byClock(a: TaskItem, b: TaskItem): number {
  return (a.task.start_time_minutes ?? 0) - (b.task.start_time_minutes ?? 0) || a.task.title.localeCompare(b.task.title, 'ru')
}

export function groupTasks(tasks: Task[], occurrences: Occurrence[], today: string, filter: TaskFilter): TaskGroup[] {
  const earliest = earliestOpen(occurrences, today)
  const buckets = new Map<GroupKey, TaskItem[]>(ORDER.map((key) => [key, []]))
  for (const task of tasks) {
    if (!matches(task, filter)) continue
    const occurrence = earliest.get(task.id)
    buckets.get(groupOf(task, occurrence, today))!.push({ task, occurrence })
  }
  return ORDER.map((key) => ({ key, title: TITLES[key], items: buckets.get(key)!.sort(key === 'schedule' ? byClock : compare) })).filter(
    (group) => group.items.length > 0,
  )
}
