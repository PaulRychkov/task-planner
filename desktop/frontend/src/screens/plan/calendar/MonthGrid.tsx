import { useTopicTone } from '../../../data/topicTones'
import { WEEKDAYS_SHORT, fromISO, sameMonth } from '../../../lib/dates'
import { isOpen, timeLabel, titleOf } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import type { DaySummary } from '../../../wellness'
import { dayLabel, dayMark, notable } from './marks'

interface MonthGridProps {
  grid: string[]
  anchor: string
  selected: string
  today: string
  byDate: Map<string, Occurrence[]>
  daySummaries: Map<string, DaySummary>
  onSelect: (date: string) => void
}

const MAX_LINES = 3

interface Line {
  key: string
  text: string
  closed: boolean
  topicId?: string | null
}

function workoutLines(summary?: DaySummary): Line[] {
  const done = summary?.workouts ?? []
  if (done.length === 0) return []
  return [{ key: 'workouts', text: 'Спорт', closed: true }]
}

function Lines({ items, summary }: { items: Occurrence[]; summary?: DaySummary }) {
  const toneOf = useTopicTone()
  const lines: Line[] = [
    ...notable(items).map((o) => ({ key: o.id, text: `${timeLabel(o)} ${titleOf(o)}`.trim(), closed: !isOpen(o), topicId: o.task?.topic_id })),
    ...workoutLines(summary),
  ]
  const shown = lines.slice(0, MAX_LINES)
  return (
    <span className="mt-1 flex w-full min-w-0 flex-col gap-0.5">
      {shown.map((line) => (
        <span
          key={line.key}
          className={cn('truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-caption', line.closed ? 'border-slate-300 bg-fill text-ink2' : 'border-bright bg-tint text-ink')}
          style={line.topicId ? { borderLeftColor: toneOf(line.topicId).solid, backgroundColor: line.closed ? undefined : toneOf(line.topicId).tint } : undefined}
        >
          {line.text}
        </span>
      ))}
      {lines.length > MAX_LINES && <span className="px-1.5 text-left text-caption text-muted">ещё {lines.length - MAX_LINES}</span>}
    </span>
  )
}

export function MonthGrid({ grid, anchor, selected, today, byDate, daySummaries, onSelect }: MonthGridProps) {
  return (
    <div data-testid="month-grid" role="group" aria-label="Месяц">
      <div className="grid grid-cols-7 border-b border-hairline">
        {WEEKDAYS_SHORT.map((label, index) => (
          <span key={label} className={cn('py-2 text-center text-caption font-medium', index > 4 ? 'text-ink2' : 'text-muted')}>
            {label}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((date) => {
          const items = byDate.get(date) ?? []
          const summary = daySummaries.get(date)
          const isToday = date === today
          const isSelected = date === selected
          return (
            <button
              key={date}
              type="button"
              data-testid={`cell-${date}`}
              data-state={dayMark(items, summary)}
              aria-label={dayLabel(date, items)}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelect(date)}
              className={cn(
                'flex min-h-[112px] flex-col items-stretch border-b border-r border-hairline px-1.5 pb-1 pt-1.5 transition-colors',
                isSelected ? 'bg-tint' : 'hover:bg-fill',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center self-center rounded-full text-body tabular-nums',
                  isToday ? 'bg-accent font-semibold text-white' : sameMonth(date, anchor) ? 'text-ink' : 'text-muted',
                )}
              >
                {fromISO(date).getDate()}
              </span>
              <Lines items={items} summary={summary} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
