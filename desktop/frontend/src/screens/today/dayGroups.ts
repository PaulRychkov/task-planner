import type { DayPlan, ScheduleItem } from '../../lib/dayPlan'
import { counted } from '../../data/dayChanges'
import { isOpen } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import type { Goal } from './OccurrenceRow'

export interface Entry {
  occurrence: Occurrence
  time?: number
  until?: number
  late?: boolean
  overdue?: boolean
  goal?: Goal
  closed: boolean
}

export interface Lead {
  item: ScheduleItem
  going: boolean
}

export interface DayGroups {
  lead: Lead | null
  next: ScheduleItem | null
  timed: Entry[]
  todo: Entry[]
  goals: Entry[]
  closed: Entry[]
  all: Occurrence[]
  first?: Occurrence
  total: number
  done: number
}

const isReached = (entry: Entry): boolean => !!entry.goal && entry.goal.done >= entry.goal.target

const OUTCOMES = ['сделано', 'прошло', 'пропущено', 'перенесено'] as const

function outcomeOf(entry: Entry): (typeof OUTCOMES)[number] {
  if (entry.occurrence.status === 'completed' || isReached(entry)) return 'сделано'
  if (!counted(entry.occurrence) || entry.occurrence.status === 'rescheduled') return 'перенесено'
  return entry.occurrence.status === 'skipped' ? 'пропущено' : 'прошло'
}

export function closedTitle(closed: Entry[]): string {
  const title = OUTCOMES.map((outcome) => ({ outcome, count: closed.filter((entry) => outcomeOf(entry) === outcome).length }))
    .filter(({ count }) => count > 0)
    .map(({ outcome, count }) => `${outcome} ${count}`)
    .join(' · ')
  return title.charAt(0).toUpperCase() + title.slice(1)
}

function timedEntry(item: ScheduleItem): Entry {
  const open = isOpen(item.occurrence)
  return {
    occurrence: item.occurrence,
    time: item.start,
    until: open && item.block && item.moment === 'now' ? item.end : undefined,
    late: open && !item.block && item.moment === 'past',
    closed: !open || (item.block && item.moment === 'past'),
  }
}

export function groupDay(plan: DayPlan): DayGroups {
  const sorted = [...plan.schedule].sort((a, b) => a.start - b.start)
  const going = sorted.filter((item) => item.block && item.moment === 'now' && isOpen(item.occurrence)).pop()
  const ahead = going ? undefined : (plan.next ?? undefined)
  const item = going ?? ahead
  const lead = item ? { item, going: !!going } : null
  const timed = sorted.filter((entry) => entry !== item).map(timedEntry)
  const todo: Entry[] = [
    ...plan.overdue.map((occurrence) => ({ occurrence, overdue: true, closed: false })),
    ...plan.tasks.map((occurrence) => ({ occurrence, closed: !isOpen(occurrence) })),
  ]
  const goals: Entry[] = plan.goals.map(({ occurrence, done, target }) => ({
    occurrence,
    goal: { done, target },
    closed: !isOpen(occurrence) || done >= target,
  }))
  const entries = [...timed, ...todo, ...goals]
  const open = (list: Entry[]) => list.filter((entry) => !entry.closed)
  const all = [...(item ? [item.occurrence] : []), ...entries.map((entry) => entry.occurrence)]
  const first = item?.occurrence ?? open(entries)[0]?.occurrence ?? entries[0]?.occurrence
  return {
    lead,
    next: going ? plan.next : null,
    timed: open(timed),
    todo: open(todo),
    goals: open(goals),
    closed: entries.filter((entry) => entry.closed),
    all,
    first,
    total: all.filter(counted).length,
    done: entries.filter((entry) => outcomeOf(entry) === 'сделано').length,
  }
}
