import { counted } from '../../data/dayChanges'
import { addDays } from '../../lib/dates'
import { isPastOpen } from '../../lib/occurrences'
import { buildTopicTree, flattenTopicTree, type TopicNode } from '../../lib/tree'
import type { Occurrence, Task, Topic } from '../../types'

export interface DayStat {
  date: string
  completed: number
  skipped: number
  missed: number
}

export interface TopicStat {
  id: string
  name: string
  depth: number
  minutes: number
  count: number
}

export const NO_TOPIC = 'none'

export const periodDates = (today: string, days: number): string[] => Array.from({ length: days }, (_, i) => addDays(today, i - days + 1))

export function dayStats(occurrences: Occurrence[], dates: string[], today: string): DayStat[] {
  const rows = new Map<string, DayStat>(dates.map((date) => [date, { date, completed: 0, skipped: 0, missed: 0 }]))
  for (const o of occurrences) {
    const row = rows.get(o.date)
    if (!row) continue
    if (o.status === 'completed') row.completed++
    else if (o.status === 'skipped') row.skipped += Number(counted(o))
    else if (o.status === 'missed' || isPastOpen(o, today)) row.missed++
  }
  return [...rows.values()]
}

export const sumDays = (days: DayStat[]): Omit<DayStat, 'date'> =>
  days.reduce((sum, d) => ({ completed: sum.completed + d.completed, skipped: sum.skipped + d.skipped, missed: sum.missed + d.missed }), {
    completed: 0,
    skipped: 0,
    missed: 0,
  })

export const workMinutes = (task: Task | null | undefined): number => task?.effort_minutes ?? task?.estimated_duration_minutes ?? 0

function subtotal(node: TopicNode, own: Map<string, { minutes: number; count: number }>): { minutes: number; count: number } {
  const sum = { ...(own.get(node.topic.id) ?? { minutes: 0, count: 0 }) }
  for (const child of node.children) {
    const part = subtotal(child, own)
    sum.minutes += part.minutes
    sum.count += part.count
  }
  return sum
}

export function topicStats(occurrences: Occurrence[], tasks: Task[], topics: Topic[]): TopicStat[] {
  const taskById = new Map(tasks.map((t) => [t.id, t]))
  const own = new Map<string, { minutes: number; count: number }>()
  for (const o of occurrences) {
    if (o.status !== 'completed') continue
    const task = o.task ?? taskById.get(o.task_id)
    const key = task?.topic_id ?? NO_TOPIC
    const row = own.get(key) ?? { minutes: 0, count: 0 }
    row.minutes += workMinutes(task)
    row.count += 1
    own.set(key, row)
  }
  const result: TopicStat[] = []
  const walk = (nodes: TopicNode[]) => {
    for (const node of nodes) {
      const total = subtotal(node, own)
      if (total.count === 0) continue
      result.push({ id: node.topic.id, name: node.topic.name, depth: node.depth, ...total })
      walk(node.children)
    }
  }
  walk(buildTopicTree(topics))
  const none = own.get(NO_TOPIC)
  if (none && none.count > 0) result.push({ id: NO_TOPIC, name: 'Без темы', depth: 0, ...none })
  return result
}

export const flatTopics = (topics: Topic[]) => flattenTopicTree(buildTopicTree(topics))
