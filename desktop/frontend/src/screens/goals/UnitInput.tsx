import type { InputHTMLAttributes } from 'react'
import { TextInput, cn } from '../../ui'

interface UnitInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'inputMode'> {
  unit: string
}

export function UnitInput({ unit, className, ...rest }: UnitInputProps) {
  return (
    <div className="relative">
      <TextInput inputMode="decimal" className={cn('pr-14', className)} {...rest} />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-body text-muted" aria-hidden>
        {unit}
      </span>
    </div>
  )
}
