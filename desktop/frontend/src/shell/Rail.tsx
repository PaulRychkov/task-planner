import { ListChecks } from 'lucide-react'
import { cn } from '../ui/cn'
import { navigate, type Screen } from '../nav/router'
import type { NavItem } from './navItems'

interface RailProps {
  items: NavItem[]
  active: Screen
}

const MAIN: Screen[] = ['today', 'plan', 'sport', 'nutrition']

export function Rail({ items, active }: RailProps) {
  const main = items.filter((item) => MAIN.includes(item.screen))
  const rest = items.filter((item) => !MAIN.includes(item.screen) && item.screen !== 'settings')
  const settings = items.find((item) => item.screen === 'settings')
  const button = (item: NavItem) => {
    const Icon = item.icon
    const selected = active === item.screen
    return (
      <button
        key={item.screen}
        type="button"
        data-testid={`nav-${item.screen}`}
        aria-current={selected ? 'page' : undefined}
        onClick={() => navigate(item.screen)}
        className={cn(
          'flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-body transition-colors',
          selected ? 'bg-tint font-semibold text-ink' : 'font-medium text-ink2 hover:bg-fill',
        )}
      >
        <Icon size={20} className={selected ? 'text-accent' : undefined} aria-hidden />
        {item.label}
      </button>
    )
  }
  return (
    <aside className="sticky top-0 flex h-dvh w-56 shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-hairline bg-surface px-3 py-4">
      <div className="mb-4 flex items-center gap-3 px-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-bright text-ink" aria-hidden>
          <ListChecks size={20} />
        </span>
        <span className="text-section font-semibold">Задачи</span>
      </div>
      <nav aria-label="Разделы" className="flex flex-1 flex-col">
        <div className="space-y-1">{main.map(button)}</div>
        <div className="mt-4 space-y-1 border-t border-hairline pt-4">{rest.map(button)}</div>
        {settings && <div className="mt-auto space-y-1 border-t border-hairline pt-4">{button(settings)}</div>}
      </nav>
    </aside>
  )
}
