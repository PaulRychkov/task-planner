import { Check } from 'lucide-react'
import { relativeDay } from '../../lib/dates'
import { duration } from '../../lib/format'
import { isOpen, timeLabel, titleOf, topicLabel } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { DONE_TONE, MARK_SLOT, Row, cn } from '../../ui'

interface OccurrenceRowProps {
  occurrence: Occurrence
  today: string
  showDate?: boolean
  showTime?: boolean
  onOpen: () => void
  onComplete: () => void
  busy?: boolean
}

const STATUS_WORD: Partial<Record<Occurrence['status'], string>> = {
  skipped: 'Пропущено',
  rescheduled: 'Перенесено',
}

export function secondaryLine(occurrence: Occurrence, today: string, showDate?: boolean): string {
  const task = occurrence.task
  const parts: string[] = []
  if (showDate) parts.push(relativeDay(occurrence.date, today))
  const topic = topicLabel(task)
  if (topic) parts.push(topic)
  const status = STATUS_WORD[occurrence.status]
  if (status) parts.push(status)
  const planned = task?.estimated_duration_minutes ?? task?.effort_minutes
  if (planned) parts.push(duration(planned))
  return parts.join(' · ')
}

const TRAILING_SLOT = 'mr-1.5 flex h-12 w-12 shrink-0 items-center justify-center md:mr-3 md:h-9 md:w-9'

export function DoneButton({ occurrence, onComplete, busy, lead }: { occurrence: Occurrence; onComplete: () => void; busy?: boolean; lead?: boolean }) {
  const completed = occurrence.status === 'completed'
  const open = isOpen(occurrence)
  return (
    <button
      type="button"
      data-testid="occurrence-done"
      aria-label={completed ? `Выполнено: ${titleOf(occurrence)}` : `Выполнить: ${titleOf(occurrence)}`}
      aria-pressed={completed}
      disabled={!(open || completed) || busy}
      onClick={onComplete}
      className={lead ? MARK_SLOT : TRAILING_SLOT}
    >
      <span
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors',
          completed ? (lead ? DONE_TONE : 'border-accent bg-accent text-white') : open ? 'border-muted' : 'border-hairline',
        )}
      >
        {completed && <Check size={18} aria-hidden />}
      </span>
    </button>
  )
}

export function OccurrenceRow({ occurrence, today, showDate, showTime = true, onOpen, onComplete, busy }: OccurrenceRowProps) {
  const time = timeLabel(occurrence)
  const closed = !isOpen(occurrence)
  return (
    <Row
      testid="occurrence-row"
      title={titleOf(occurrence)}
      secondary={secondaryLine(occurrence, today, showDate)}
      muted={closed}
      leading={
        showTime ? <span className="w-12 text-left text-secondary tabular-nums text-ink2">{time || ' '}</span> : undefined
      }
      onPress={onOpen}
      trailing={<DoneButton occurrence={occurrence} onComplete={onComplete} busy={busy} />}
    />
  )
}
