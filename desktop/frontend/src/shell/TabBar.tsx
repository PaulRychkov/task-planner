import { cn } from '../ui/cn'
import { navigate, type Screen } from '../nav/router'
import { isMoreScreen, type NavItem } from './navItems'

interface TabBarProps {
  items: NavItem[]
  active: Screen
}

export function TabBar({ items, active }: TabBarProps) {
  return (
    <nav
      aria-label="Разделы"
      className="sticky bottom-0 z-30 flex border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom,0px)]"
    >
      {items.map((item) => {
        const Icon = item.icon
        const selected = item.screen === 'more' ? isMoreScreen(active) : active === item.screen
        return (
          <button
            key={item.screen}
            type="button"
            data-testid={`bottom-${item.screen}`}
            aria-current={selected ? 'page' : undefined}
            onClick={() => navigate(item.screen)}
            className="flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0 pt-1"
          >
            <span className={cn('flex h-8 w-14 items-center justify-center rounded-full transition-colors', selected && 'bg-tint')}>
              <Icon size={24} className={selected ? 'text-accent' : 'text-ink2'} aria-hidden />
            </span>
            <span className={cn('max-w-full truncate text-caption tracking-tight', selected ? 'font-semibold text-ink' : 'font-medium text-ink2')}>
              {item.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
