import { Check } from 'lucide-react'
import { isOpen, titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { DONE_TONE, MARK_SLOT, cn } from '../../ui'

export interface Goal {
  done: number
  target: number
}

interface DoneButtonProps {
  occurrence: Occurrence
  onComplete: () => void
  busy?: boolean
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

function circleTone({ completed, open, inverted, ringed }: { completed: boolean; open: boolean; inverted?: boolean; ringed: boolean }): string {
  if (inverted) return completed ? 'border-white bg-white text-accent' : 'border-white'
  if (completed) return DONE_TONE
  if (ringed) return 'border-transparent'
  return open ? 'border-muted' : 'border-hairline'
}

export function DoneButton({ occurrence, onComplete, busy, goal, inverted }: DoneButtonProps) {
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
      className={MARK_SLOT}
    >
      <span
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors',
          circleTone({ completed, open, inverted, ringed }),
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
      <span className="pointer-events-none absolute inset-y-0 left-1 w-12 md:left-2 md:w-9">
        <GoalRing goal={goal} label={`${titleOf(occurrence)}: сделано`} />
      </span>
    </span>
  )
}
