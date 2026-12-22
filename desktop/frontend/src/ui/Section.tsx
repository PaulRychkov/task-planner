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
}

export function Section({ title, count, action, children, testid, className, quiet }: SectionProps) {
  return (
    <section data-testid={testid} className={cn('mt-6 first:mt-0', className)}>
      {(title || action) && (
        <div className="flex min-h-11 items-center justify-between gap-3 px-1 md:min-h-10 md:px-0">
          <h2 className={cn('min-w-0', quiet ? 'text-secondary font-semibold text-ink2' : 'text-section font-semibold')}>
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
