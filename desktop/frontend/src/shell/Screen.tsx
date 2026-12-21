import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { checkConnection, useOnline } from '../data/connection'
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
}

function OfflineLine() {
  return (
    <div role="status" data-testid="offline-line" className="flex min-h-10 items-center gap-3 border-b border-hairline bg-surface px-4 text-secondary text-ink md:px-6">
      <span className="h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden />
      <span className="min-w-0 flex-1">Нет связи с сервером</span>
      <Button variant="text" className="min-h-10 py-0 md:min-h-8" onClick={() => void checkConnection()}>
        Повторить
      </Button>
    </div>
  )
}

export function Screen({ title, subtitle, actions, onBack, children, width = 'narrow', testid }: ScreenProps) {
  const online = useOnline()
  const limit = width === 'wide' ? 'max-w-[1100px]' : 'max-w-[720px]'
  return (
    <div data-testid={testid} className="min-h-full">
      <header className="sticky top-0 z-20 border-b border-hairline bg-surface pt-[env(safe-area-inset-top,0px)] md:static md:border-0 md:bg-transparent">
        <div className={cn('flex min-h-14 w-full items-center gap-1 px-2 md:min-h-16 md:px-6 md:pt-4', limit)}>
          {onBack && <IconButton icon={ChevronLeft} label="Назад" onClick={onBack} data-testid="screen-back" />}
          <div className={cn('min-w-0 flex-1 py-2', !onBack && 'pl-2 md:pl-0')}>
            <h1 className="line-clamp-2 break-words text-title font-semibold">{title}</h1>
            {subtitle && (
              <div className="text-secondary text-muted">
                {typeof subtitle === 'string' ? <span className="block truncate">{subtitle}</span> : subtitle}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">{actions}</div>
        </div>
      </header>
      {!online && <OfflineLine />}
      <div className={cn('w-full px-4 pb-24 pt-4 md:px-6 md:pb-10', limit)}>{children}</div>
    </div>
  )
}
