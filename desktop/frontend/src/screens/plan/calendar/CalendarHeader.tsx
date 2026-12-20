import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, IconButton, Menu, Segmented } from '../../../ui'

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

const DESKTOP_VIEWS: { value: CalendarView; label: string; testid: string }[] = [
  { value: 'month', label: 'Месяц', testid: 'view-month' },
  { value: 'week', label: 'Неделя', testid: 'view-week' },
  { value: 'day', label: 'День', testid: 'view-day' },
]

const PHONE_VIEWS = DESKTOP_VIEWS.filter((item) => item.value !== 'day')

export function CalendarHeader({ title, view, desktop, atToday, onShift, onToday, onView }: CalendarHeaderProps) {
  const current = PHONE_VIEWS.find((item) => item.value === view)?.label ?? 'Неделя'
  return (
    <div className="flex flex-wrap items-center gap-x-1 px-2 pb-2 md:px-0">
      <IconButton icon={ChevronLeft} label="Назад" onClick={() => onShift(-1)} data-testid="calendar-prev" />
      <h2 className="min-w-max flex-1 text-center text-section font-semibold md:flex-none md:px-2 md:text-left" data-testid="calendar-title">
        {title}
      </h2>
      <IconButton icon={ChevronRight} label="Вперёд" onClick={() => onShift(1)} data-testid="calendar-next" />
      {!atToday && (
        <Button variant="text" onClick={onToday} data-testid="calendar-today" className="md:ml-1">
          Сегодня
        </Button>
      )}
      <div className="ml-auto flex">
        {desktop ? (
          <Segmented value={view} options={DESKTOP_VIEWS} onChange={onView} label="Вид календаря" />
        ) : (
          <Menu
            label="Вид календаря"
            testid="calendar-view-menu"
            items={PHONE_VIEWS.map((item) => ({ key: item.value, label: item.label, selected: item.value === view, onSelect: () => onView(item.value), testid: item.testid }))}
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-expanded={open}
                onClick={toggle}
                data-testid="calendar-view"
                className="inline-flex min-h-control items-center gap-1 rounded-xl px-3 text-body font-medium text-ink active:bg-fill"
              >
                {current}
                <ChevronDown size={20} className="text-muted" aria-hidden />
              </button>
            )}
          />
        )}
      </div>
    </div>
  )
}
