import type { ReactNode } from 'react'

interface EmptyProps {
  title?: string
  children?: ReactNode
  action?: ReactNode
  testid?: string
}

export function Empty({ title, children, action, testid }: EmptyProps) {
  return (
    <div data-testid={testid} className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {title && <h3 className="text-section font-semibold">{title}</h3>}
      {children && <p className="max-w-sm text-body text-muted">{children}</p>}
      {action}
    </div>
  )
}
