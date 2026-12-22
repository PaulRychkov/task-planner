import { WEEKDAYS_SHORT, fromISO } from '../../../lib/dates'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import type { DaySummary } from '../../../wellness'
import { DayMarker } from './DayMarker'
import { dayLabel, dayMark } from './marks'

interface WeekStripProps {
  dates: string[]
  selected: string
  today: string
  byDate: Map<string, Occurrence[]>
  daySummaries: Map<string, DaySummary>
  onSelect: (date: string) => void
}

export function WeekStrip({ dates, selected, today, byDate, daySummaries, onSelect }: WeekStripProps) {
  return (
    <div data-testid="week-strip" role="group" aria-label="Неделя" className="grid grid-cols-7 rounded-2xl border border-hairline bg-surface">
      {dates.map((date, index) => {
        const items = byDate.get(date) ?? []
        const mark = dayMark(items, daySummaries.get(date))
        const isToday = date === today
        const isSelected = date === selected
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
              'flex min-h-[72px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 transition-colors',
              isSelected ? 'bg-tint' : 'hover:bg-fill',
            )}
          >
            <span className={cn('text-caption font-medium', index > 4 ? 'text-ink2' : 'text-muted')}>{WEEKDAYS_SHORT[index]}</span>
            <span
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full text-body tabular-nums',
                isToday ? 'bg-accent font-semibold text-white' : 'text-ink',
              )}
            >
              {fromISO(date).getDate()}
            </span>
            <DayMarker mark={mark} />
          </button>
        )
      })}
    </div>
  )
}
