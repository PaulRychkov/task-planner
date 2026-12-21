import { minutesToTime } from '../../lib/dates'
import type { GoalItem, ScheduleItem } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { isOpen, titleOf, topicLabel } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { Progress, Row, cn } from '../../ui'
import { DoneButton } from './OccurrenceRow'

interface DayRowProps {
  onOpen: () => void
  onComplete: () => void
  busy?: boolean
}

const CLOSED_WORD: Partial<Record<Occurrence['status'], string>> = {
  completed: 'Сделано',
  skipped: 'Пропущено',
}

function scheduleLine(item: ScheduleItem, now: number): string {
  const o = item.occurrence
  const parts: string[] = []
  const closed = CLOSED_WORD[o.status]
  if (closed) parts.push(closed)
  else if (item.moment === 'now') parts.push(item.end > item.start ? `Идёт, осталось ${duration(item.end - now)}` : 'Сейчас')
  const topic = topicLabel(o.task)
  if (topic) parts.push(topic)
  if (item.end > item.start && item.moment !== 'now') parts.push(duration(item.end - item.start))
  return parts.join(' · ')
}

export function ScheduleRow({ item, now, onOpen, onComplete, busy }: DayRowProps & { item: ScheduleItem; now: number }) {
  const o = item.occurrence
  const current = item.moment === 'now' && isOpen(o)
  const faded = item.moment === 'past' || !isOpen(o)
  return (
    <Row
      testid="occurrence-row"
      title={titleOf(o)}
      secondary={scheduleLine(item, now)}
      muted={faded}
      selected={current}
      className={cn(current && 'before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-[inherit] before:bg-bright')}
      leading={
        <span className="flex w-12 flex-col text-left tabular-nums leading-tight" data-testid="schedule-time">
          <span className={cn('text-secondary font-medium', faded ? 'text-muted' : 'text-ink')}>{minutesToTime(item.start)}</span>
          {item.end > item.start && <span className="text-caption text-muted">{minutesToTime(item.end)}</span>}
        </span>
      }
      onPress={onOpen}
      trailing={<DoneButton occurrence={o} onComplete={onComplete} busy={busy} />}
    />
  )
}

function goalLine(item: GoalItem): string {
  const o = item.occurrence
  const left = item.target - item.done
  if (o.status === 'skipped') return 'Пропущено'
  if (o.status === 'completed' || left <= 0) return `${duration(item.done)} · цель выполнена`
  return `${duration(item.done)} из ${duration(item.target)} · осталось ${duration(left)}`
}

export function GoalRow({ item, onOpen, onComplete, busy }: DayRowProps & { item: GoalItem }) {
  const o = item.occurrence
  const reached = o.status === 'completed' || item.done >= item.target
  return (
    <Row
      testid="occurrence-row"
      title={titleOf(o)}
      muted={!isOpen(o)}
      secondary={
        <span className="block" data-testid="goal-progress">
          <span className="block truncate">{goalLine(item)}</span>
          <span className="mt-1.5 block pb-1">
            <Progress value={item.done} target={item.target} tone={reached ? 'ok' : 'plain'} label={`${titleOf(o)}: сделано`} thin />
          </span>
        </span>
      }
      onPress={onOpen}
      trailing={<DoneButton occurrence={o} onComplete={onComplete} busy={busy} />}
    />
  )
}
