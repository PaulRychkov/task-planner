import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, IconButton, Segmented, cn } from '../../../ui'

export type CalendarView = 'month' | 'week' | 'day'

interface CalendarHeaderProps {
  title: string
  view: CalendarView
  desktop: boolean
  atToday: boolean
  onShift: (direction: -1 | 1) => void
  onToday: () => void
  onView: (view: CalendarView) => void
}

const VIEWS: { value: CalendarView; label: string; testid: string }[] = [
  { value: 'month', label: 'Месяц', testid: 'view-month' },
  { value: 'week', label: 'Неделя', testid: 'view-week' },
  { value: 'day', label: 'День', testid: 'view-day' },
]

function PhoneHeader({ title, view, atToday, onShift, onToday, onView }: Omit<CalendarHeaderProps, 'desktop'>) {
  const month = view === 'month'
  return (
    <div className="flex items-center pb-2">
      <button
        type="button"
        aria-expanded={month}
        aria-label={month ? `${title}: свернуть до недели` : `${title}: показать месяц`}
        data-testid="calendar-view"
        onClick={() => onView(month ? 'week' : 'month')}
        className="flex min-h-control min-w-0 flex-1 items-center gap-1 rounded-xl pl-2 pr-1 text-left active:bg-fill"
      >
        <h2 className="min-w-0 truncate text-section font-semibold" data-testid="calendar-title">
          {title}
        </h2>
        <ChevronDown size={20} className={cn('shrink-0 text-muted transition-transform', month && 'rotate-180')} aria-hidden />
      </button>
      {!atToday && (
        <Button variant="text" onClick={onToday} data-testid="calendar-today" className="px-2">
          Сегодня
        </Button>
      )}
      <IconButton icon={ChevronLeft} label="Назад" onClick={() => onShift(-1)} data-testid="calendar-prev" />
      <IconButton icon={ChevronRight} label="Вперёд" onClick={() => onShift(1)} data-testid="calendar-next" />
    </div>
  )
}

export function CalendarHeader({ desktop, ...rest }: CalendarHeaderProps) {
  if (!desktop) return <PhoneHeader {...rest} />
  const { title, view, atToday, onShift, onToday, onView } = rest
  return (
    <div className="flex flex-wrap items-center gap-x-1 pb-2">
      <IconButton icon={ChevronLeft} label="Назад" onClick={() => onShift(-1)} data-testid="calendar-prev" />
      <h2 className="min-w-max px-2 text-section font-semibold" data-testid="calendar-title">
        {title}
      </h2>
      <IconButton icon={ChevronRight} label="Вперёд" onClick={() => onShift(1)} data-testid="calendar-next" />
      {!atToday && (
        <Button variant="text" onClick={onToday} data-testid="calendar-today" className="ml-1">
          Сегодня
        </Button>
      )}
      <div className="ml-auto flex">
        <Segmented value={view} options={VIEWS} onChange={onView} label="Вид календаря" />
      </div>
    </div>
  )
}
