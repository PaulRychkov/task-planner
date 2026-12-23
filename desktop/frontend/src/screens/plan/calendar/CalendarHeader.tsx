import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, IconButton, Segmented } from '../../../ui'

export type CalendarView = 'month' | 'week' | 'day'

interface CalendarHeaderProps {
  title: string
  view: CalendarView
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

export function CalendarHeader({ title, view, atToday, onShift, onToday, onView }: CalendarHeaderProps) {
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
