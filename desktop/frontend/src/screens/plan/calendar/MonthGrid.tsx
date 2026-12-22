import { WEEKDAYS_SHORT, fromISO, sameMonth } from '../../../lib/dates'
import { isOpen, timeLabel, titleOf } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import type { DaySummary } from '../../../wellness'
import { DayMarker } from './DayMarker'
import { dayLabel, dayMark, notable } from './marks'

interface MonthGridProps {
  grid: string[]
  anchor: string
  selected: string
  today: string
  byDate: Map<string, Occurrence[]>
  daySummaries: Map<string, DaySummary>
  desktop: boolean
  onSelect: (date: string) => void
}

const MAX_LINES = 3

function workoutLines(summary?: DaySummary): { key: string; text: string; closed: boolean }[] {
  const done = summary?.workouts ?? []
  if (done.length === 0) return []
  return [{ key: 'workouts', text: 'Спорт', closed: true }]
}

function Lines({ items, summary }: { items: Occurrence[]; summary?: DaySummary }) {
  const lines = [
    ...notable(items).map((o) => ({ key: o.id, text: `${timeLabel(o)} ${titleOf(o)}`.trim(), closed: !isOpen(o) })),
    ...workoutLines(summary),
  ]
  const shown = lines.slice(0, MAX_LINES)
  return (
    <span className="mt-1 hidden w-full min-w-0 flex-col gap-0.5 md:flex">
      {shown.map((line) => (
        <span
          key={line.key}
          className={cn('truncate rounded-md px-1.5 py-0.5 text-left text-caption', line.closed ? 'bg-fill text-ink2' : 'bg-tint text-ink')}
        >
          {line.text}
        </span>
      ))}
      {lines.length > MAX_LINES && <span className="px-1.5 text-left text-caption text-muted">ещё {lines.length - MAX_LINES}</span>}
    </span>
  )
}

export function MonthGrid({ grid, anchor, selected, today, byDate, daySummaries, desktop, onSelect }: MonthGridProps) {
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
          const mark = dayMark(items, summary)
          const isToday = date === today
          const isSelected = date === selected
          const inMonth = sameMonth(date, anchor)
          return (
            <button
              key={date}
              type="button"
              data-testid={`cell-${date}`}
              data-state={mark}
              aria-label={dayLabel(date, items)}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelect(date)}
              className={cn(
                'flex min-h-12 flex-col items-center border-b border-hairline px-0.5 pb-1 pt-1 transition-colors md:min-h-[112px] md:items-stretch md:border-r md:px-1.5 md:pt-1.5',
                isSelected && 'bg-tint',
                !isSelected && 'hover:bg-fill',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-full text-body tabular-nums md:h-7 md:w-7',
                  isToday ? 'bg-accent font-semibold text-white' : inMonth ? 'text-ink' : 'text-muted',
                )}
              >
                {fromISO(date).getDate()}
              </span>
              {!desktop && <DayMarker mark={mark} />}
              {desktop && <Lines items={items} summary={summary} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
