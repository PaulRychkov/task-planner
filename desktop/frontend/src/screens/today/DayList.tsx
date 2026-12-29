import { useState, type ReactNode } from 'react'
import { ChevronDown, ClockAlert } from 'lucide-react'
import { aboutNode } from '../../components/Meta'
import { dayShort, daysBetween, minutesToTime } from '../../lib/dates'
import { duration } from '../../lib/format'
import { titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { List, Mark, Row, Section, cn, useShort } from '../../ui'
import { NowCard } from './NowCard'
import { DoneButton } from './OccurrenceRow'
import { closedTitle, type DayGroups, type Entry } from './dayGroups'
import type { OccurrenceActions } from './occurrenceActions'

const MINUTES_IN_DAY = 24 * 60

interface DayListProps {
  groups: DayGroups
  effort: { done: number; target: number }
  today: string
  now: number
  actions: OccurrenceActions
  selected?: string
  overdueAction: ReactNode
  onOpen: (occurrence: Occurrence) => void
}

function valueText(entry: Entry, today: string): string {
  if (entry.occurrence.status === 'skipped') return entry.occurrence.moved_note ?? 'пропущено'
  if (entry.goal) return `${entry.goal.done} / ${entry.goal.target} мин`
  if (entry.overdue) return daysBetween(today, entry.occurrence.date) === -1 ? 'Вчера' : dayShort(entry.occurrence.date)
  if (entry.until !== undefined) return `идёт до ${minutesToTime(entry.until % MINUTES_IN_DAY)}`
  return entry.time === undefined ? '' : minutesToTime(entry.time)
}

function Value({ entry, today }: { entry: Entry; today: string }) {
  const text = valueText(entry, today)
  if (!text) return null
  const tone = entry.closed ? 'text-muted' : entry.overdue || entry.late ? 'text-danger' : 'text-ink2'
  return (
    <span
      data-testid={entry.goal && entry.occurrence.status !== 'skipped' ? 'goal-progress' : 'row-value'}
      className={cn('flex items-center gap-1 whitespace-nowrap text-secondary font-medium tabular-nums', tone)}
    >
      {entry.late && <ClockAlert size={16} role="img" aria-label="время прошло" />}
      {text}
    </span>
  )
}

function Note({ children }: { children: string }) {
  return (
    <span data-testid="goals-note" className="text-secondary text-muted tabular-nums">
      {children}
    </span>
  )
}

export function DayList({ groups, effort, today, now, actions, selected, overdueAction, onOpen }: DayListProps) {
  const [unfolded, setUnfolded] = useState(false)
  const short = useShort()
  const { lead, next, timed, todo, goals, closed } = groups

  const row = (entry: Entry) => {
    const { occurrence, goal } = entry
    return (
      <Row
        key={occurrence.id}
        testid="occurrence-row"
        even
        muted={entry.closed}
        selected={selected === occurrence.id}
        title={<span className="line-clamp-2">{titleOf(occurrence)}</span>}
        secondary={aboutNode(occurrence)}
        value={<Value entry={entry} today={today} />}
        prefix={<DoneButton goal={goal} occurrence={occurrence} onComplete={() => actions.complete(occurrence)} busy={actions.busy} />}
        onPress={() => onOpen(occurrence)}
      />
    )
  }

  const group = (testid: string, title: string, entries: Entry[], action?: ReactNode) =>
    entries.length > 0 && (
      <Section compact title={title} testid={testid} action={action}>
        <List>{entries.map(row)}</List>
      </Section>
    )

  const left = effort.target - effort.done

  const card = lead && (
    <NowCard
      lead={lead}
      next={next}
      now={now}
      selected={selected === lead.item.occurrence.id}
      busy={actions.busy}
      onOpen={() => onOpen(lead.item.occurrence)}
      onComplete={() => actions.complete(lead.item.occurrence)}
    />
  )
  const schedule = group('day-timed', 'По времени', timed)
  const chores = group('day-tasks', 'Дела', todo, overdueAction)
  const efforts = group('day-goals', 'Цели на день', goals, <Note>{left > 0 ? `осталось ${duration(left)}` : 'всё выполнено'}</Note>)
  const folded = closed.length > 0 && (
    <List className="mt-3">
      <Row
        testid="closed-toggle"
        muted
        expanded={unfolded}
        title={closedTitle(closed)}
        prefix={
          <Mark>
            <ChevronDown size={22} aria-hidden className={cn('text-muted transition-transform', unfolded && 'rotate-180')} />
          </Mark>
        }
        onPress={() => setUnfolded(!unfolded)}
      />
      {unfolded && closed.map(row)}
    </List>
  )

  if (short && card && (timed.length > 0 || todo.length > 0 || goals.length > 0)) {
    return (
      <div data-testid="day-list" className="grid grid-cols-2 items-start gap-3">
        <div className="min-w-0">
          {card}
          {efforts}
        </div>
        <div className="min-w-0">
          {schedule}
          {chores}
          {folded}
        </div>
      </div>
    )
  }

  return (
    <div data-testid="day-list">
      {card}
      {schedule}
      {chores}
      {efforts}
      {folded}
    </div>
  )
}
