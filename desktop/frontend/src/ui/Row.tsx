import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from './cn'

interface RowProps {
  title: ReactNode
  secondary?: ReactNode
  leading?: ReactNode
  value?: ReactNode
  trailing?: ReactNode
  prefix?: ReactNode
  current?: boolean
  expanded?: boolean
  chevron?: boolean
  dense?: boolean
  even?: boolean
  wrap?: boolean
  top?: boolean
  muted?: boolean
  selected?: boolean
  onPress?: () => void
  onLongPress?: () => void
  testid?: string
  className?: string
  pressLabel?: string
}

export function List({ children, className, testid, flush }: { children: ReactNode; className?: string; testid?: string; flush?: boolean }) {
  const frame = flush ? 'border-y border-hairline bg-surface' : 'rounded-2xl bg-surface shadow-card md:rounded-xl md:border md:border-hairline md:shadow-none [&>li:first-child]:rounded-t-2xl [&>li:last-child]:rounded-b-2xl md:[&>li:first-child]:rounded-t-[11px] md:[&>li:last-child]:rounded-b-[11px]'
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
  prefix,
  current,
  expanded,
  chevron,
  dense,
  even,
  wrap,
  top,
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
    'flex min-w-0 flex-1 gap-3',
    top ? 'items-start' : 'items-center',
    even ? 'py-1.5' : 'py-2',
    prefix ? 'pl-1 pr-4' : 'px-4',
    even ? 'min-h-[60px] md:min-h-14' : dense ? 'min-h-12 md:min-h-9' : 'min-h-14 md:min-h-11',
  )
  return (
    <li
      data-testid={testid}
      aria-current={current ? 'time' : undefined}
      onContextMenu={
        onLongPress
          ? (event) => {
              event.preventDefault()
              onLongPress()
            }
          : undefined
      }
      className={cn(
        'relative flex after:absolute after:bottom-0 after:left-4 after:right-4 after:h-px after:bg-hairline last:after:hidden',
        top ? 'items-start' : 'items-center',
        selected && 'bg-tint',
        className,
      )}
    >
      {prefix}
      {onPress ? (
        <button
          type="button"
          onClick={onPress}
          aria-label={pressLabel}
          aria-expanded={expanded}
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
