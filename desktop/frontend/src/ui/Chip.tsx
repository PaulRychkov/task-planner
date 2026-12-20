import type { ReactNode } from 'react'
import { cn } from './cn'

interface ChipProps {
  on: boolean
  onClick: () => void
  children: ReactNode
  testid?: string
  className?: string
}

export function Chip({ on, onClick, children, testid, className }: ChipProps) {
  return (
    <button
      type="button"
      data-testid={testid}
      aria-pressed={on}
      onClick={onClick}
      className={cn('flex min-h-control items-center md:min-h-control-md', className)}
    >
      <span
        className={cn(
          'flex h-9 items-center justify-center rounded-xl px-3 text-secondary transition-colors md:h-8',
          on ? 'bg-tint font-semibold text-ink' : 'bg-fill font-medium text-ink2 hover:bg-tint',
        )}
      >
        {children}
      </span>
    </button>
  )
}
