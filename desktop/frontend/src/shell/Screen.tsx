import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { checkConnection, useOnline } from '../data/connection'
import { useLink } from '../data/link'
import { useHeld } from '../data/resource'
import { dayShort, minutesToTime, toISO, todayISO } from '../lib/dates'
import { Button, IconButton } from '../ui/Button'
import { cn } from '../ui/cn'
import { useShort } from '../ui/useMedia'

interface ScreenProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  onBack?: () => void
  children: ReactNode
  width?: 'narrow' | 'wide'
  testid?: string
}

export const HEADER_FRAME = 'sticky top-0 z-20 shrink-0 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top,0px)]'

export const HEADER_TITLE = 'text-title font-bold'

function ConnectionLine({ alarming, text, onRetry }: { alarming: boolean; text: string; onRetry?: () => void }) {
  const short = useShort()
  return (
    <div role="status" data-testid="offline-line" className={cn('flex items-center gap-3 border-b border-hairline bg-surface px-4 py-1 text-secondary text-ink md:px-6', short ? 'min-h-8' : 'min-h-10')}>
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

function savedAt(ms: number): string {
  const at = new Date(ms)
  const time = minutesToTime(at.getHours() * 60 + at.getMinutes())
  return toISO(at) === todayISO() ? time : `${dayShort(toISO(at))}, ${time}`
}

export function OfflineLine() {
  const online = useOnline()
  const link = useLink()
  const held = useHeld()
  if (!online) {
    const text = held.loadedAt ? `Нет связи с сервером. Показано загруженное на ${savedAt(held.loadedAt)}` : 'Нет связи с сервером'
    return <ConnectionLine alarming text={text} onRetry={() => void checkConnection()} />
  }
  if (!link?.waitingForFirst) return null
  if (link.trouble && held.changedAt) return <ConnectionLine alarming text={`${link.trouble}. Показано сохранённое здесь, на ${savedAt(held.changedAt)}`} />
  return <ConnectionLine alarming={link.troubled} text={link.text} />
}

export function Screen({ title, subtitle, actions, onBack, children, width = 'narrow', testid }: ScreenProps) {
  const short = useShort()
  const limit = width === 'wide' ? 'max-w-[1100px]' : 'max-w-[720px]'
  return (
    <div data-testid={testid} className="min-h-full">
      <header className={cn(HEADER_FRAME, !short && 'md:static md:border-0 md:bg-transparent')}>
        <div className={cn('flex w-full items-center gap-1 px-2 md:px-6', short ? 'min-h-12' : 'min-h-14 md:min-h-16 md:pt-4', limit)}>
          {onBack && <IconButton icon={ChevronLeft} label="Назад" onClick={onBack} data-testid="screen-back" />}
          <div className={cn('min-w-0 flex-1', short ? 'flex items-baseline gap-2 py-1' : 'py-2', !onBack && 'pl-2 md:pl-0')}>
            <h1 className={cn('line-clamp-2 break-words', HEADER_TITLE)}>{title}</h1>
            {subtitle && (
              <div className="min-w-0 text-secondary text-muted">
                {typeof subtitle === 'string' ? <span className="block truncate">{subtitle}</span> : subtitle}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 empty:hidden">{actions}</div>
        </div>
      </header>
      <OfflineLine />
      <div className={cn('w-full px-4 md:px-6', short ? 'pb-4 pt-2' : 'pb-6 pt-4 md:pb-10', limit)}>{children}</div>
    </div>
  )
}
