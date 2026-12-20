import { WEEKDAYS_SHORT, dayMonth, fromISO, sameMonth, weekdayFull } from '../../../lib/dates'
import { count } from '../../../lib/format'
import { isOpen, isRoutine, timeLabel, titleOf } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import type { DaySummary } from '../../../wellness'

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

function notable(items: Occurrence[]): Occurrence[] {
  return items.filter((o) => !isRoutine(o))
}

function dayState(items: Occurrence[], summary?: DaySummary): 'open' | 'closed' | 'none' {
  const marked = notable(items)
  if (marked.some(isOpen) || (summary?.planned.length ?? 0) > 0) return 'open'
  return marked.length > 0 || (summary?.workouts.length ?? 0) > 0 ? 'closed' : 'none'
}

function ariaLabel(date: string, items: Occurrence[]): string {
  const open = items.filter(isOpen).length
  const state = items.length === 0 ? 'задач нет' : `${count(items.length, 'задача', 'задачи', 'задач')}, не выполнено ${open}`
  return `${weekdayFull(date)}, ${dayMonth(date)}: ${state}`
}

function Lines({ items, summary }: { items: Occurrence[]; summary?: DaySummary }) {
  const lines = [
    ...notable(items).map((o) => ({ key: o.id, text: `${timeLabel(o)} ${titleOf(o)}`.trim(), closed: !isOpen(o) })),
    ...(summary?.workouts ?? []).map((w) => ({ key: w.id, text: w.title, closed: true })),
    ...(summary?.planned ?? []).map((p) => ({ key: `plan-${p.title}`, text: p.title, closed: false })),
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
          <span
            key={label}
            className={cn('py-2 text-center text-caption font-medium', index > 4 ? 'text-ink2' : 'text-muted')}
          >
            {label}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {grid.map((date) => {
          const items = byDate.get(date) ?? []
          const summary = daySummaries.get(date)
          const state = dayState(items, summary)
          const isToday = date === today
          const isSelected = date === selected
          const inMonth = sameMonth(date, anchor)
          return (
            <button
              key={date}
              type="button"
              data-testid={`cell-${date}`}
              data-state={state}
              aria-label={ariaLabel(date, items)}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelect(date)}
              className={cn(
                'flex min-h-[52px] flex-col items-center border-b border-hairline px-0.5 pb-1 pt-1 transition-colors md:min-h-[112px] md:items-stretch md:border-r md:px-1.5 md:pt-1.5',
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
              {!desktop && (
                <span
                  aria-hidden
                  className={cn('mt-1 h-1.5 w-1.5 rounded-full', state === 'open' ? 'bg-bright' : state === 'closed' ? 'bg-muted' : 'bg-transparent')}
                />
              )}
              {desktop && <Lines items={items} summary={summary} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
