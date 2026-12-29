import { minutesToTime } from '../../lib/dates'
import type { GoalItem, ScheduleItem } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { aboutOf, isOpen, titleOf } from '../../lib/occurrences'
import { Row, cn } from '../../ui'
import { DoneButton } from './OccurrenceRow'

interface DayRowProps {
  onOpen: () => void
  onComplete: () => void
  busy?: boolean
}

export function RowValue({ children, tone, testid = 'row-value' }: { children: string; tone?: string; testid?: string }) {
  return (
    <span data-testid={testid} className={cn('whitespace-nowrap text-secondary font-medium tabular-nums', tone ?? 'text-ink2')}>
      {children}
    </span>
  )
}

export function ScheduleRow({ item, onOpen, onComplete, busy }: DayRowProps & { item: ScheduleItem }) {
  const o = item.occurrence
  const current = item.moment === 'now' && isOpen(o)
  const faded = item.moment === 'past' || !isOpen(o)
  const skipped = o.status === 'skipped'
  const about = [aboutOf(o), item.block ? duration(item.end - item.start) : undefined].filter(Boolean).join(' · ')
  return (
    <Row
      testid="occurrence-row"
      even
      title={<span className="line-clamp-2">{titleOf(o)}</span>}
      secondary={about || undefined}
      muted={faded}
      selected={current}
      value={<RowValue tone={faded ? 'text-muted' : undefined}>{skipped ? (o.moved_note ?? 'пропущено') : current && item.block ? `идёт до ${minutesToTime(item.end % (24 * 60))}` : minutesToTime(item.start)}</RowValue>}
      prefix={<DoneButton occurrence={o} onComplete={onComplete} busy={busy} />}
      onPress={onOpen}
    />
  )
}

export function GoalRow({ item, onOpen, onComplete, busy }: DayRowProps & { item: GoalItem }) {
  const o = item.occurrence
  const skipped = o.status === 'skipped'
  return (
    <Row
      testid="occurrence-row"
      even
      title={<span className="line-clamp-2">{titleOf(o)}</span>}
      secondary={aboutOf(o)}
      muted={!isOpen(o)}
      value={
        skipped ? (
          <RowValue tone="text-muted">{o.moved_note ?? 'пропущено'}</RowValue>
        ) : (
          <RowValue testid="goal-progress">{`${item.done} / ${item.target} мин`}</RowValue>
        )
      }
      prefix={<DoneButton goal={item} occurrence={o} onComplete={onComplete} busy={busy} />}
      onPress={onOpen}
    />
  )
}
