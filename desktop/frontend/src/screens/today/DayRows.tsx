import { Check } from 'lucide-react'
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
  completed: 'Состоялось',
  skipped: 'Пропущено',
}

function scheduleLine(item: ScheduleItem): string {
  const o = item.occurrence
  const parts: string[] = []
  const closed = CLOSED_WORD[o.status]
  if (closed) parts.push(o.status === 'completed' && !item.block ? 'Сделано' : closed)
  else if (item.moment === 'now') parts.push('Идёт сейчас')
  const topic = topicLabel(o.task)
  if (topic) parts.push(topic)
  if (item.block) parts.push(duration(item.end - item.start))
  return parts.join(' · ')
}

export function ScheduleRow({ item, onOpen, onComplete, busy }: DayRowProps & { item: ScheduleItem }) {
  const o = item.occurrence
  const current = item.moment === 'now' && isOpen(o)
  const faded = item.moment === 'past' || !isOpen(o)
  return (
    <Row
      testid="occurrence-row"
      title={titleOf(o)}
      secondary={scheduleLine(item)}
      muted={faded}
      selected={current}
      className={cn(current && 'before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-[inherit] before:bg-bright')}
      leading={
        <span className="flex w-12 flex-col text-left tabular-nums leading-tight" data-testid="schedule-time">
          <span className={cn('text-secondary font-medium', faded ? 'text-muted' : 'text-ink')}>{minutesToTime(item.start)}</span>
          {item.block && <span className="text-caption text-muted">{minutesToTime(item.end)}</span>}
        </span>
      }
      onPress={onOpen}
      value={item.block && o.status === 'completed' ? <Check size={20} className="text-success" role="img" aria-label="Состоялось" /> : undefined}
      trailing={item.block ? undefined : <DoneButton occurrence={o} onComplete={onComplete} busy={busy} />}
    />
  )
}

function goalText(item: GoalItem): string {
  return `${item.done} из ${item.target} мин`
}

export function GoalRow({ item, onOpen }: Pick<DayRowProps, 'onOpen'> & { item: GoalItem }) {
  const o = item.occurrence
  const reached = o.status === 'completed' || item.done >= item.target
  const skipped = o.status === 'skipped'
  return (
    <Row
      testid="occurrence-row"
      wrap
      title={
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 break-words">{titleOf(o)}</span>
          <span
            data-testid="goal-progress"
            className={cn('flex shrink-0 items-center gap-1 text-secondary tabular-nums', reached ? 'font-medium text-ink' : 'text-ink2')}
          >
            {skipped ? 'Пропущено' : reached ? <><Check size={16} className="text-success" aria-hidden />Готово</> : goalText(item)}
          </span>
        </span>
      }
      muted={!isOpen(o) && !reached}
      secondary={
        <span className="mt-2 block pb-1">
          <Progress value={item.done} target={item.target} tone={reached ? 'ok' : 'plain'} label={`${titleOf(o)}: сделано`} />
        </span>
      }
      onPress={onOpen}
    />
  )
}
