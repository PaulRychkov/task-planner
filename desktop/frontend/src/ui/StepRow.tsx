import type { ReactNode } from 'react'

interface StepRowProps {
  label: string
  hint?: ReactNode
  children: ReactNode
}

export function StepRow({ label, hint, children }: StepRowProps) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-body text-ink">{label}</span>
        {hint && <span className="block text-secondary text-muted">{hint}</span>}
      </span>
      {children}
    </div>
  )
}
