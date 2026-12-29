import { useState } from 'react'
import { ChevronDown, ClockAlert } from 'lucide-react'
import { minutesToTime, relativeDay } from '../../lib/dates'
import type { DayPlan } from '../../lib/dayPlan'
import { isOpen, titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { List, Mark, Progress, Row, cn } from '../../ui'
import { DoneButton } from './OccurrenceRow'
import type { OccurrenceActions } from './occurrenceActions'

const MINUTES_IN_DAY = 24 * 60

interface Entry {
  occurrence: Occurrence
  time?: number
  until?: number
  late?: boolean
  goal?: { done: number; target: number }
  current: boolean
  closed: boolean
  overdue?: boolean
}

interface DayListProps {
  plan: DayPlan
  today: string
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

function entriesOf(plan: DayPlan): Entry[] {
  const overdue: Entry[] = plan.overdue.map((occurrence) => ({ occurrence, current: false, closed: false, overdue: true }))
  const sorted = [...plan.schedule].sort((a, b) => a.start - b.start)
  const live = sorted.filter((item) => item.block && item.moment === 'now' && isOpen(item.occurrence)).pop()
  const timed: Entry[] = sorted.map((item) => {
    const open = isOpen(item.occurrence)
    return {
      occurrence: item.occurrence,
      time: item.start,
      until: open && item.block && item.moment === 'now' ? item.end : undefined,
      late: open && !item.block && item.moment === 'past',
      current: item === live,
      closed: !open || (item.block && item.moment === 'past'),
    }
  })
  const tasks: Entry[] = plan.tasks.map((occurrence) => ({ occurrence, current: false, closed: !isOpen(occurrence) }))
  const goals: Entry[] = plan.goals.map((item) => ({
    occurrence: item.occurrence,
    goal: { done: item.done, target: item.target },
    current: false,
    closed: !isOpen(item.occurrence) || item.done >= item.target,
  }))
  return [...overdue, ...timed, ...tasks, ...goals]
}

function Value({ entry, today }: { entry: Entry; today: string }) {
  const tone = entry.closed ? 'text-muted' : entry.overdue || entry.late ? 'text-danger' : entry.current ? 'text-bright' : 'text-accent'
  const skipped = entry.occurrence.status === 'skipped'
  const text = skipped
    ? 'пропущено'
    : entry.goal
      ? `${entry.goal.done} / ${entry.goal.target} мин`
      : entry.overdue
        ? relativeDay(entry.occurrence.date, today)
        : entry.until !== undefined
          ? `идёт до ${minutesToTime(entry.until % MINUTES_IN_DAY)}`
          : entry.time !== undefined
            ? minutesToTime(entry.time)
            : ''
  if (!text) return null
  return (
    <span
      data-testid={entry.goal && !skipped ? 'goal-progress' : 'row-value'}
      className={cn('flex items-center gap-1 text-secondary tabular-nums', tone, entry.current ? 'font-bold' : 'font-semibold')}
    >
      {entry.late && <ClockAlert size={16} role="img" aria-label="время прошло" />}
      {text}
    </span>
  )
}

export function DayList({ plan, today, actions, onOpen }: DayListProps) {
  const [unfolded, setUnfolded] = useState(false)
  const entries = entriesOf(plan)
  const open = entries.filter((entry) => !entry.closed)
  const closed = entries.filter((entry) => entry.closed)

  if (entries.length === 0) return null

  const row = (entry: Entry) => {
    const { occurrence, goal, current } = entry
    const title = titleOf(occurrence)
    return (
      <Row
        key={occurrence.id}
        testid="occurrence-row"
        current={current}
        muted={entry.closed}
        className={current ? 'before:absolute before:inset-y-3 before:left-1 before:w-[3px] before:rounded-full before:bg-accent' : undefined}
        title={<span className="line-clamp-2">{title}</span>}
        bar={
          goal && occurrence.status !== 'skipped' ? <Progress value={goal.done} target={goal.target} tone={goal.done >= goal.target ? 'ok' : 'plain'} label={`${title}: сделано`} thin /> : undefined
        }
        value={<Value entry={entry} today={today} />}
        prefix={<DoneButton lead occurrence={occurrence} onComplete={() => actions.complete(occurrence)} busy={actions.busy} />}
        onPress={() => onOpen(occurrence)}
      />
    )
  }

  return (
    <List testid="day-list">
      {open.map(row)}
      {closed.length > 0 && (
        <Row
          testid="closed-toggle"
          muted
          expanded={unfolded}
          title={`Сделано ${closed.length}`}
          prefix={
            <Mark>
              <ChevronDown size={22} aria-hidden className={cn('text-muted transition-transform', unfolded && 'rotate-180')} />
            </Mark>
          }
          onPress={() => setUnfolded(!unfolded)}
        />
      )}
      {unfolded && closed.map(row)}
    </List>
  )
}
