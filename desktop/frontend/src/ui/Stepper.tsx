import { Minus, Plus } from 'lucide-react'
import { NumberInput } from './Field'
import { cn } from './cn'

interface StepperProps {
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  label?: string
  disabled?: boolean
  testid?: string
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, suffix, label, disabled, testid }: StepperProps) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  const button = 'flex h-12 w-12 shrink-0 items-center justify-center text-ink active:bg-tint disabled:text-muted md:h-9 md:w-9'
  return (
    <span
      className={cn('inline-flex items-center rounded-xl border bg-surface', disabled ? 'border-hairline bg-fill text-muted' : 'border-muted')}
      data-testid={testid}
    >
      <button
        type="button"
        className={button}
        disabled={disabled || value <= min}
        onClick={() => onChange(clamp(value - step))}
        aria-label={label ? `${label}: меньше` : 'Меньше'}
      >
        <Minus size={20} aria-hidden />
      </button>
      <NumberInput
        className="h-12 w-14 grow bg-transparent py-1 text-center text-body font-semibold outline-none disabled:text-muted md:h-9"
        value={value === 0 ? undefined : value}
        placeholder="0"
        label={label}
        disabled={disabled}
        onChange={(v) => onChange(clamp(v ?? min))}
      />
      {suffix && <span className="pr-1 text-secondary text-muted">{suffix}</span>}
      <button
        type="button"
        className={button}
        disabled={disabled || value >= max}
        onClick={() => onChange(clamp(value + step))}
        aria-label={label ? `${label}: больше` : 'Больше'}
      >
        <Plus size={20} aria-hidden />
      </button>
    </span>
  )
}
