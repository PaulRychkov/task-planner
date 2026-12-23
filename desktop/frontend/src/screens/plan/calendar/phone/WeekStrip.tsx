import { WEEKDAYS_SHORT, fromISO, weekRange } from '../../../../lib/dates'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import type { DaySummary } from '../../../../wellness'
import { dayLabel, dayMark } from '../marks'

interface WeekStripProps {
  anchor: string
  selected: string
  today: string
  byDate: Map<string, Occurrence[]>
  summaries: Map<string, DaySummary>
  live: boolean
  onSelect: (date: string) => void
}

export function WeekStrip({ anchor, selected, today, byDate, summaries, live, onSelect }: WeekStripProps) {
  return (
    <div data-testid={live ? 'week-strip' : undefined} role="group" aria-label="Неделя" className="grid grid-cols-7 px-1">
      {weekRange(anchor).map((date, index) => {
        const items = byDate.get(date) ?? []
        const mark = dayMark(items, summaries.get(date))
        const isToday = date === today
        const isSelected = date === selected
        return (
          <button
            key={date}
            type="button"
            data-testid={live ? `cell-${date}` : undefined}
            data-state={mark}
            tabIndex={live ? undefined : -1}
            aria-label={isSelected ? `${dayLabel(date, items)}. Нажмите ещё раз, чтобы открыть записи дня` : dayLabel(date, items)}
            aria-pressed={isSelected}
            aria-current={isToday ? 'date' : undefined}
            onClick={() => onSelect(date)}
            className="flex h-14 flex-col items-center justify-center rounded-xl active:bg-fill"
          >
            <span className={cn('text-caption', isToday ? 'font-semibold text-accent' : index > 4 ? 'text-ink2' : 'text-muted')}>{WEEKDAYS_SHORT[index]}</span>
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-body tabular-nums',
                isSelected ? 'bg-accent font-semibold text-white' : isToday ? 'bg-tint font-semibold text-accent' : 'text-ink',
              )}
            >
              {fromISO(date).getDate()}
            </span>
            <span aria-hidden className={cn('h-1 w-1 rounded-full', mark === 'open' ? 'bg-bright' : mark === 'closed' ? 'bg-muted' : 'bg-transparent')} />
          </button>
        )
      })}
    </div>
  )
}
