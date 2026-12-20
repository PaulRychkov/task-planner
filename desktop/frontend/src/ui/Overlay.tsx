import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLayer } from '../nav/layers'
import { cn } from './cn'

export type OverlayAlign = 'bottom' | 'center' | 'right' | 'full'

interface OverlayProps {
  align: OverlayAlign
  label: string
  onDismiss: () => void
  children: ReactNode
  testid?: string
  scrim?: boolean
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const PANEL: Record<OverlayAlign, string> = {
  bottom: 'w-full justify-center',
  center: 'w-full justify-center',
  right: 'w-full justify-end',
  full: 'w-full',
}

const ALIGN: Record<OverlayAlign, string> = {
  bottom: 'items-end justify-center',
  center: 'items-center justify-center p-4',
  right: 'items-stretch justify-end',
  full: 'items-stretch justify-stretch',
}

export function Overlay({ align, label, onDismiss, children, testid, scrim = true }: OverlayProps) {
  useLayer(true, onDismiss)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => previous?.focus?.({ preventScroll: true })
  }, [])

  const trapTab = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex', ALIGN[align])}>
      {scrim && <div className="absolute inset-0 animate-fade-in bg-ink/40" onClick={onDismiss} aria-hidden />}
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-testid={testid}
        onKeyDown={trapTab}
        className={cn('relative flex max-h-full min-h-0 outline-none', PANEL[align])}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
