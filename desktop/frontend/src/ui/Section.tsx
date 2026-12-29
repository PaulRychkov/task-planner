import type { ReactNode } from 'react'
import { cn } from './cn'

interface SectionProps {
  title?: ReactNode
  count?: number
  action?: ReactNode
  children: ReactNode
  testid?: string
  className?: string
  quiet?: boolean
  compact?: boolean
}

export function Section({ title, count, action, children, testid, className, quiet, compact }: SectionProps) {
  return (
    <section data-testid={testid} className={cn('first:mt-0', compact ? 'mt-3' : 'mt-6', className)}>
      {(title || action) && (
        <div className={cn('flex items-center justify-between gap-3 px-1 md:px-0', compact ? 'min-h-8' : 'min-h-11 md:min-h-10')}>
          <h2 className={cn('min-w-0', quiet || compact ? 'text-secondary font-semibold text-ink2' : 'text-section font-semibold')}>
            {title}
            {count !== undefined && <span className="ml-2 font-normal text-muted">{count}</span>}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
