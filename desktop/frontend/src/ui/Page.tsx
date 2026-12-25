import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from './Button'
import { cn } from './cn'
import { Overlay } from './Overlay'
import { useDesktop } from './useMedia'

interface PageProps {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  testid?: string
}

export function Page({ title, onClose, children, footer, testid }: PageProps) {
  const desktop = useDesktop()
  return (
    <Overlay align={desktop ? 'right' : 'full'} label={title} onDismiss={onClose} testid={testid} scrim={desktop}>
      <div
        className={cn(
          'flex h-dvh min-h-0 w-full flex-col bg-surface [@media(max-height:300px)]:block [@media(max-height:300px)]:overflow-y-auto',
          desktop ? 'max-w-[520px] animate-panel-in shadow-float' : 'animate-sheet-in',
        )}
      >
        <header className="flex shrink-0 items-center gap-1 border-b border-hairline pl-2 pr-4 md:px-4">
          <IconButton icon={X} label="Закрыть" onClick={onClose} data-testid="page-close" />
          <h2 className="min-w-0 flex-1 truncate py-3 text-section font-semibold">{title}</h2>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6 [@media(max-height:300px)]:overflow-visible">{children}</div>
        {footer && (
          <footer className="shrink-0 border-t border-hairline bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-6">
            <div className="flex flex-wrap items-center gap-2">{footer}</div>
          </footer>
        )}
      </div>
    </Overlay>
  )
}
