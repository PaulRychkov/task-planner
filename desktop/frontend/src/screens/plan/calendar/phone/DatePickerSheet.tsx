import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { WEEKDAYS_SHORT, addMonths, dayMonth, fromISO, monthGrid, monthTitle, sameMonth, startOfMonth, weekdayFull } from '../../../../lib/dates'
import { IconButton, Sheet, cn } from '../../../../ui'
import { Pages } from './Pages'
import { useSwipe } from './useSwipe'

interface DatePickerSheetProps {
  selected: string
  today: string
  onPick: (date: string) => void
  onClose: () => void
}

function Month({ month, live, selected, today, onPick }: Omit<DatePickerSheetProps, 'onClose'> & { month: string; live: boolean }) {
  return (
    <div className="grid grid-cols-7">
      {monthGrid(month).map((date) => (
        <button
          key={date}
          type="button"
          data-testid={live ? `pick-${date}` : undefined}
          tabIndex={live ? undefined : -1}
          aria-label={`${weekdayFull(date)}, ${dayMonth(date)}`}
          aria-pressed={date === selected}
          aria-current={date === today ? 'date' : undefined}
          onClick={() => onPick(date)}
          className="flex h-11 items-center justify-center"
        >
          <span
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full text-body tabular-nums',
              date === selected
                ? 'bg-accent font-semibold text-white'
                : date === today
                  ? 'bg-tint font-semibold text-accent'
                  : sameMonth(date, month)
                    ? 'text-ink'
                    : 'text-muted opacity-60',
            )}
          >
            {fromISO(date).getDate()}
          </span>
        </button>
      ))}
    </div>
  )
}

function Calendar({ selected, today, onPick }: Omit<DatePickerSheetProps, 'onClose'>) {
  const [month, setMonth] = useState(() => startOfMonth(selected))
  const surface = useSwipe((direction) => setMonth((current) => addMonths(current, direction)))
  return (
    <div className="px-2 pb-3">
      <div className="flex items-center justify-between">
        <IconButton icon={ChevronLeft} label="Предыдущий месяц" onClick={() => setMonth(addMonths(month, -1))} data-testid="picker-prev" />
        <p className="text-section font-semibold" aria-live="polite" data-testid="picker-title">
          {monthTitle(month)}
        </p>
        <IconButton icon={ChevronRight} label="Следующий месяц" onClick={() => setMonth(addMonths(month, 1))} data-testid="picker-next" />
      </div>
      <div className="grid grid-cols-7">
        {WEEKDAYS_SHORT.map((label) => (
          <span key={label} className="py-1 text-center text-caption text-muted">
            {label}
          </span>
        ))}
      </div>
      <div ref={surface} className="touch-pan-y select-none">
        <Pages anchors={[addMonths(month, -1), month, addMonths(month, 1)]}>
          {({ anchor, live }) => <Month month={anchor} live={live} selected={selected} today={today} onPick={onPick} />}
        </Pages>
      </div>
    </div>
  )
}

export function DatePickerSheet({ onClose, ...rest }: DatePickerSheetProps) {
  return (
    <Sheet title="Перейти к дате" onClose={onClose} size="form" testid="date-picker">
      <Calendar {...rest} />
    </Sheet>
  )
}
