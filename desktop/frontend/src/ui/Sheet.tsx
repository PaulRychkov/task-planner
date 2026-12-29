import type { ReactNode } from 'react'
import { Button } from './Button'
import { cn } from './cn'
import { Overlay } from './Overlay'
import { useDesktop } from './useMedia'

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'choice' | 'form'
  testid?: string
}

export function Sheet({ title, onClose, children, footer, size = 'choice', testid }: SheetProps) {
  const desktop = useDesktop()
  return (
    <Overlay align={desktop ? 'center' : 'bottom'} label={title} onDismiss={onClose} testid={testid}>
      <div
        className={cn(
          'flex min-h-0 w-full flex-col bg-surface shadow-float animate-sheet-in [@media(max-height:300px)]:block [@media(max-height:300px)]:max-h-dvh [@media(max-height:300px)]:overflow-y-auto',
          desktop ? 'max-h-[80dvh] max-w-[480px] rounded-2xl [@media(min-height:301px)_and_(max-height:500px)]:max-h-[calc(100dvh-16px)]' : 'rounded-t-3xl',
          !desktop && (size === 'choice' ? 'max-h-[60dvh]' : 'max-h-[88dvh]'),
        )}
      >
        {!desktop && <div className="mx-auto mt-2 h-1 w-8 shrink-0 rounded-full bg-slate-300" aria-hidden />}
        <header className="flex shrink-0 items-center gap-3 px-4 pt-1 md:px-6 md:pt-4">
          <h2 className="line-clamp-2 min-w-0 flex-1 break-words text-section font-semibold">{title}</h2>
          <Button variant="text" onClick={onClose} data-testid="sheet-close">
            Закрыть
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [@media(max-height:300px)]:overflow-visible">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-hairline px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
            {footer}
          </footer>
        )}
      </div>
    </Overlay>
  )
}
