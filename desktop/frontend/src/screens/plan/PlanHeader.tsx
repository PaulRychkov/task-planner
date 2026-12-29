import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { fromISO } from '../../lib/dates'
import { HEADER_FRAME, HEADER_TITLE } from '../../shell/Screen'
import { cn, useShort } from '../../ui'

export type CalendarMode = 'day' | '3days' | 'month'
export type PlanView = CalendarMode | 'list'

const VIEW_STORE = 'calendar-view'

export function rememberedMode(): CalendarMode {
  const stored = localStorage.getItem(VIEW_STORE)
  return stored === '3days' || stored === 'month' ? stored : 'day'
}

export const rememberMode = (mode: CalendarMode): void => localStorage.setItem(VIEW_STORE, mode)

const VIEWS: { value: PlanView; label: string; testid: string }[] = [
  { value: 'day', label: 'День', testid: 'view-day' },
  { value: '3days', label: '3 дня', testid: 'view-3days' },
  { value: 'month', label: 'Месяц', testid: 'view-month' },
  { value: 'list', label: 'Список', testid: 'plan-tab-tasks' },
]

interface PlanHeaderProps {
  title: string
  view: PlanView
  onView: (view: PlanView) => void
  onPick?: () => void
  onToday?: () => void
  today?: string
  action?: ReactNode
}

export function PlanHeader({ title, view, onView, onPick, onToday, today, action }: PlanHeaderProps) {
  const short = useShort()
  const heading = (
    <h2 className={cn('min-w-0 truncate', HEADER_TITLE)} data-testid="calendar-title">
      {title}
    </h2>
  )
  return (
    <header className={HEADER_FRAME} data-testid="calendar-header">
      <div className={cn('flex flex-wrap items-center px-2', short ? 'min-h-12 gap-x-2' : 'min-h-14')}>
        {onPick ? (
          <button type="button" aria-haspopup="dialog" aria-label={`${title}: выбрать дату`} onClick={onPick} data-testid="calendar-picker" className="flex h-11 min-w-0 max-w-full items-center rounded-xl pl-2 active:bg-fill">
            {heading}
            <ChevronDown size={18} className="shrink-0 text-muted" aria-hidden />
          </button>
        ) : (
          <div className="flex h-11 min-w-0 items-center pl-2">{heading}</div>
        )}
        {onToday && today && (
          <button type="button" aria-label="Перейти к сегодня" title="Сегодня" onClick={onToday} data-testid="calendar-today" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl active:bg-fill">
            <span className="flex h-[26px] w-[26px] items-center justify-center rounded-lg border-2 border-ink text-caption font-bold leading-none tabular-nums">
              {fromISO(today).getDate()}
            </span>
          </button>
        )}
        <div role="tablist" aria-label="Вид плана" className="ml-auto flex shrink-0">
          {VIEWS.map((option) => {
            const chosen = option.value === view
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={chosen}
                data-testid={option.testid}
                onClick={() => onView(option.value)}
                className="flex h-11 min-w-11 items-center justify-center"
              >
                <span className={cn('flex h-8 items-center whitespace-nowrap rounded-full px-1.5 text-secondary', chosen ? 'bg-tint font-semibold text-ink' : 'font-medium text-ink2')}>
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>
        {action}
      </div>
    </header>
  )
}
