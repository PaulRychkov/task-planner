import { ChevronDown, ListTodo } from 'lucide-react'
import { fromISO } from '../../../../lib/dates'
import { IconButton, cn } from '../../../../ui'

export type PhoneView = 'day' | '3days' | 'month'

const VIEWS: { value: PhoneView; label: string }[] = [
  { value: 'day', label: 'День' },
  { value: '3days', label: '3 дня' },
  { value: 'month', label: 'Месяц' },
]

interface PhoneHeaderProps {
  today: string
  away: boolean
  title: string
  view: PhoneView
  onToday: () => void
  onPick: () => void
  onView: (view: PhoneView) => void
  onTasks: () => void
}

export function PhoneHeader({ today, away, title, view, onToday, onPick, onView, onTasks }: PhoneHeaderProps) {
  return (
    <header className="shrink-0 border-b border-hairline bg-surface pt-[env(safe-area-inset-top,0px)]" data-testid="calendar-header">
      <div className="flex min-h-14 flex-wrap items-center px-2">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${title}: выбрать дату`}
          onClick={onPick}
          data-testid="calendar-picker"
          className="flex h-11 min-w-0 max-w-full items-center rounded-xl pl-1 active:bg-fill"
        >
          <h2 className="min-w-0 truncate text-section font-semibold" data-testid="calendar-title">
            {title}
          </h2>
          <ChevronDown size={18} className="shrink-0 text-muted" aria-hidden />
        </button>
        {away && (
          <button type="button" aria-label="Перейти к сегодня" title="Сегодня" onClick={onToday} data-testid="calendar-today" className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl active:bg-fill">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg border-2 border-ink text-caption font-bold leading-none tabular-nums">
              {fromISO(today).getDate()}
            </span>
          </button>
        )}
        <div role="tablist" aria-label="Вид календаря" className="ml-auto flex shrink-0">
          {VIEWS.map((option) => {
            const chosen = option.value === view
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={chosen}
                data-testid={`view-${option.value}`}
                onClick={() => onView(option.value)}
                className="flex h-11 min-w-11 items-center justify-center"
              >
                <span className={cn('flex h-8 items-center whitespace-nowrap rounded-full px-1.5 text-secondary', chosen ? 'bg-tint font-semibold text-ink' : 'font-medium text-muted')}>
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>
        <IconButton icon={ListTodo} label="Список задач" onClick={onTasks} data-testid="plan-tab-tasks" className="!w-11" />
      </div>
    </header>
  )
}
