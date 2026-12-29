import { Target } from 'lucide-react'
import { TopicDot } from '../../../../components/Meta'
import { dayMonth } from '../../../../lib/dates'
import { isOpen, titleOf } from '../../../../lib/occurrences'
import { cn } from '../../../../ui'
import type { DayFacts } from './dayFacts'

const LINES = 4

interface Line {
  key: string
  text: string
  label?: string
  goal?: boolean
  topicId?: string | null
  tone: string
}

const LINE = 'block h-[18px] w-full truncate rounded px-0.5 text-left text-[calc(11px*var(--fs,1))] leading-[18px] tracking-tight'

function linesOf(facts: DayFacts): Line[] {
  const lines: Line[] = facts.tasks.map((o) => ({
    key: o.id,
    text: titleOf(o),
    topicId: o.task?.topic_id,
    tone: isOpen(o) ? 'border border-hairline bg-surface text-ink' : 'bg-fill text-muted line-through',
  }))
  const workout = facts.workout
  if (workout) {
    lines.push({
      key: 'workout',
      text: workout.state === 'done' ? `✓ ${workout.short}` : workout.short,
      tone: workout.state === 'done' ? 'bg-[#E7F6F1] text-ink' : workout.state === 'skipped' ? 'bg-fill text-muted line-through' : 'border border-bright bg-surface text-ink',
    })
  }
  for (const o of facts.goals?.items ?? []) {
    lines.push({ key: o.id, text: titleOf(o), label: `цель: ${titleOf(o)}`, goal: true, topicId: o.task?.topic_id, tone: isOpen(o) ? 'bg-tint text-ink' : 'bg-fill text-muted line-through' })
  }
  if (facts.food) lines.push({ key: 'food', text: facts.food.short, tone: 'bg-fill text-ink2' })
  return lines
}

export function UntimedColumn({ date, facts, live, onDay }: { date: string; facts: DayFacts; live: boolean; onDay: (date: string) => void }) {
  const lines = linesOf(facts)
  const shown = lines.length > LINES ? lines.slice(0, LINES - 1) : lines
  const rest = lines.length - shown.length
  return (
    <div className="min-w-0 flex-1 border-l border-hairline">
      {lines.length > 0 && (
        <button
          type="button"
          data-testid={live ? `untimed-${date}` : undefined}
          aria-label={`${dayMonth(date)}, без времени: ${lines.map((l) => l.label ?? l.text).join(', ')}`}
          onClick={() => onDay(date)}
          className="flex min-h-11 w-full flex-col justify-start gap-0.5 p-0.5"
        >
          {shown.map((line) => (
            <span key={line.key} className={cn(LINE, line.tone)}>
              {line.goal && !line.topicId && <Target size={11} className="mr-0.5 inline-block align-[-1px] text-accent" aria-hidden />}
              <TopicDot topicId={line.topicId} className="mr-0.5 !h-1.5 !w-1.5 align-[1px]" />
              {line.text}
            </span>
          ))}
          {rest > 0 && <span className="px-1 text-left text-caption text-muted">ещё {rest}</span>}
        </button>
      )}
    </div>
  )
}
