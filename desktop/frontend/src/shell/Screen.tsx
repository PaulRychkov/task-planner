import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { checkConnection, useOnline } from '../data/connection'
import { useLink } from '../data/link'
import { Button, IconButton } from '../ui/Button'
import { cn } from '../ui/cn'

interface ScreenProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  onBack?: () => void
  children: ReactNode
  width?: 'narrow' | 'wide'
  testid?: string
  pinned?: boolean
}

function ConnectionLine({ alarming, text, onRetry }: { alarming: boolean; text: string; onRetry?: () => void }) {
  return (
    <div role="status" data-testid="offline-line" className="flex min-h-10 items-center gap-3 border-b border-hairline bg-surface px-4 text-secondary text-ink md:px-6">
      <span className={cn('h-2 w-2 shrink-0 rounded-full', alarming ? 'bg-danger' : 'bg-primary')} aria-hidden />
      <span className="min-w-0 flex-1">{text}</span>
      {onRetry && (
        <Button variant="text" className="min-h-10 py-0 md:min-h-8" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </div>
  )
}

export function OfflineLine() {
  const online = useOnline()
  const link = useLink()
  if (!online) return <ConnectionLine alarming text="Нет связи с сервером" onRetry={() => void checkConnection()} />
  if (link?.waitingForFirst) return <ConnectionLine alarming={link.troubled} text={link.text} />
  return null
}

export function Screen({ title, subtitle, actions, onBack, children, width = 'narrow', testid, pinned }: ScreenProps) {
  const limit = width === 'wide' ? 'max-w-[1100px]' : 'max-w-[720px]'
  return (
    <div data-testid={testid} className="min-h-full">
      <header className={cn('bg-canvas pt-[env(safe-area-inset-top,0px)] md:static md:border-0 md:bg-transparent', !!(onBack || actions || pinned) && 'sticky top-0 z-20 border-b border-hairline')}>
        <div className={cn('flex min-h-14 w-full items-center gap-1 px-2 md:min-h-16 md:px-6 md:pt-4', limit)}>
          {onBack && <IconButton icon={ChevronLeft} label="Назад" onClick={onBack} data-testid="screen-back" />}
          <div className={cn('min-w-0 flex-1 py-2', !onBack && 'pl-2 md:pl-0')}>
            <h1 className={cn('line-clamp-2 break-words font-bold md:text-title md:font-semibold', pinned ? 'text-title' : 'text-big')}>{title}</h1>
            {subtitle && (
              <div className="text-secondary text-muted">
                {typeof subtitle === 'string' ? <span className="block truncate">{subtitle}</span> : subtitle}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 empty:hidden">{actions}</div>
        </div>
      </header>
      <OfflineLine />
      <div data-screen-body className={cn('w-full px-4 pb-6 pt-4 md:px-6 md:pb-10', limit)}>
        {children}
      </div>
    </div>
  )
}
