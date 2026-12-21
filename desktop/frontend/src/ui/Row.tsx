import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from './cn'

interface RowProps {
  title: ReactNode
  secondary?: ReactNode
  leading?: ReactNode
  value?: ReactNode
  trailing?: ReactNode
  chevron?: boolean
  dense?: boolean
  wrap?: boolean
  muted?: boolean
  selected?: boolean
  onPress?: () => void
  onLongPress?: () => void
  testid?: string
  className?: string
  pressLabel?: string
}

export function List({ children, className, testid, flush }: { children: ReactNode; className?: string; testid?: string; flush?: boolean }) {
  const frame = flush ? 'border-y border-hairline bg-surface' : 'rounded-2xl border border-hairline bg-surface md:rounded-xl [&>li:first-child]:rounded-t-[15px] [&>li:last-child]:rounded-b-[15px] md:[&>li:first-child]:rounded-t-[11px] md:[&>li:last-child]:rounded-b-[11px]'
  return (
    <ul data-testid={testid} className={cn(frame, className)}>
      {children}
    </ul>
  )
}

export function Row({
  title,
  secondary,
  leading,
  value,
  trailing,
  chevron,
  dense,
  wrap,
  muted,
  selected,
  onPress,
  onLongPress,
  testid,
  className,
  pressLabel,
}: RowProps) {
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center justify-center text-ink2">{leading}</span>}
      <span className="min-w-0 flex-1 text-left">
        <span className={cn('block break-words text-body', muted ? 'text-muted' : 'text-ink')}>{title}</span>
        {secondary && <span className={cn('block text-secondary text-muted', wrap ? 'break-words' : 'truncate')}>{secondary}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-body text-muted">{value}</span>}
      {chevron && <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />}
    </>
  )
  const area = cn(
    'flex min-w-0 flex-1 items-center gap-3 px-4 py-2',
    dense ? 'min-h-12 md:min-h-9' : 'min-h-14 md:min-h-11',
  )
  return (
    <li
      data-testid={testid}
      onContextMenu={
        onLongPress
          ? (event) => {
              event.preventDefault()
              onLongPress()
            }
          : undefined
      }
      className={cn(
        'relative flex items-center after:absolute after:bottom-0 after:left-4 after:right-0 after:h-px after:bg-hairline last:after:hidden',
        selected && 'bg-tint',
        className,
      )}
    >
      {onPress ? (
        <button
          type="button"
          onClick={onPress}
          aria-label={pressLabel}
          className={cn(area, 'rounded-[inherit] text-left transition-colors', selected ? 'active:bg-tint-press' : 'active:bg-tint hover:bg-fill')}
        >
          {body}
        </button>
      ) : (
        <div className={area}>{body}</div>
      )}
      {trailing}
    </li>
  )
}
