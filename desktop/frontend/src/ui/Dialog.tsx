import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, type ButtonVariant } from './Button'
import { Overlay } from './Overlay'

export interface DialogAction {
  label: string
  onSelect: () => void
  variant?: ButtonVariant
  icon?: LucideIcon
  testid?: string
}

interface DialogProps {
  title: string
  children?: ReactNode
  actions: DialogAction[]
  onDismiss: () => void
  testid?: string
}

export function Dialog({ title, children, actions, onDismiss, testid }: DialogProps) {
  return (
    <Overlay align="center" label={title} onDismiss={onDismiss} testid={testid}>
      <div className="w-full max-w-[360px] animate-fade-in rounded-2xl bg-surface p-6 shadow-float">
        <h2 className="text-section font-semibold">{title}</h2>
        {children && <div className="mt-2 text-body text-ink2">{children}</div>}
        <div className="mt-6 flex flex-col gap-2">
          {actions.map((action) => (
            <Button
              key={action.label}
              variant={action.variant ?? 'tonal'}
              icon={action.icon}
              onClick={action.onSelect}
              data-testid={action.testid}
              block
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    </Overlay>
  )
}
