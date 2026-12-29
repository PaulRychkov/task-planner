import { CircleAlert, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { cn } from './cn'

interface NoticeProps {
  tone?: 'error' | 'info'
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
  inline?: boolean
  testid?: string
}

export function Notice({ tone = 'error', children, actionLabel, onAction, inline, testid }: NoticeProps) {
  const Icon = tone === 'error' ? CircleAlert : Info
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      data-testid={testid}
      className={cn('flex items-start gap-3 py-3', inline ? '' : 'rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none px-4 md:rounded-xl')}
    >
      <Icon size={20} className={cn('mt-0.5 shrink-0', tone === 'error' ? 'text-danger' : 'text-accent')} aria-hidden />
      <p className="min-w-0 flex-1 break-words text-body text-ink">{children}</p>
      {actionLabel && onAction && (
        <Button variant="text" onClick={onAction} className="-my-2 shrink-0">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
