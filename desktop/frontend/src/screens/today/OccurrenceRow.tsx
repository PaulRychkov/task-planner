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

export interface Goal {
  done: number
  target: number
}

interface DoneButtonProps {
  occurrence: Occurrence
  onComplete: () => void
  busy?: boolean
  lead?: boolean
  goal?: Goal
  inverted?: boolean
}

const RING_RADIUS = 12.5
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

function GoalRing({ goal, label }: { goal: Goal; label: string }) {
  const share = goal.target > 0 ? Math.min(1, Math.max(0, goal.done / goal.target)) : 0
  return (
    <svg
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={goal.target}
      aria-valuenow={Math.min(goal.done, goal.target)}
      viewBox="0 0 28 28"
      className="pointer-events-none absolute inset-0 m-auto h-7 w-7 -rotate-90"
    >
      <circle cx="14" cy="14" r={RING_RADIUS} fill="none" strokeWidth="3" className="stroke-slate-300" />
      {share > 0 && (
        <circle
          cx="14"
          cy="14"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${share * RING_LENGTH} ${RING_LENGTH}`}
          className={share >= 1 ? 'stroke-success' : 'stroke-bright'}
        />
      )}
    </svg>
  )
}

function circleTone({ completed, open, lead, inverted, ringed }: { completed: boolean; open: boolean; lead?: boolean; inverted?: boolean; ringed: boolean }): string {
  if (inverted) return completed ? 'border-white bg-white text-accent' : 'border-white'
  if (completed) return lead ? DONE_TONE : 'border-accent bg-accent text-white'
  if (ringed) return 'border-transparent'
  return open ? 'border-muted' : 'border-hairline'
}

export function DoneButton({ occurrence, onComplete, busy, lead, goal, inverted }: DoneButtonProps) {
  const completed = occurrence.status === 'completed'
  const open = isOpen(occurrence)
  const ringed = !!goal && !completed && occurrence.status !== 'skipped'
  const button = (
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
          circleTone({ completed, open, lead, inverted, ringed }),
        )}
      >
        {completed && <Check size={18} aria-hidden />}
      </span>
    </button>
  )
  if (!ringed) return button
  return (
    <span className="relative flex shrink-0">
      {button}
      <span className={cn('pointer-events-none absolute inset-y-0', lead ? 'left-1 w-12 md:left-2 md:w-9' : 'left-0 w-12 md:w-9')}>
        <GoalRing goal={goal} label={`${titleOf(occurrence)}: сделано`} />
      </span>
    </span>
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
