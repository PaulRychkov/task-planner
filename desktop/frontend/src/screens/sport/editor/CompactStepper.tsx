import { Minus, Plus } from 'lucide-react'
import { NumberInput, cn } from '../../../ui'

interface CompactStepperProps {
  value: number
  onChange: (value: number) => void
  label: string
  step?: number
  max?: number
  className?: string
}

const BUTTON = 'flex h-12 w-11 shrink-0 items-center justify-center text-ink active:bg-tint disabled:text-muted md:h-9'

export function CompactStepper({ value, onChange, label, step = 1, max = 999, className }: CompactStepperProps) {
  const clamp = (next: number) => Math.min(max, Math.max(0, Math.round(next * 100) / 100))
  return (
    <span className={cn('inline-flex min-w-0 items-center rounded-xl border border-muted bg-surface', className)}>
      <button type="button" className={BUTTON} disabled={value <= 0} onClick={() => onChange(clamp(value - step))} aria-label={`${label}: меньше`}>
        <Minus size={20} aria-hidden />
      </button>
      <NumberInput
        className="h-12 w-11 min-w-0 flex-1 bg-transparent text-center text-body font-semibold outline-none md:h-9"
        value={value === 0 ? undefined : value}
        placeholder="0"
        label={label}
        onChange={(next) => onChange(clamp(next ?? 0))}
      />
      <button type="button" className={BUTTON} disabled={value >= max} onClick={() => onChange(clamp(value + step))} aria-label={`${label}: больше`}>
        <Plus size={20} aria-hidden />
      </button>
    </span>
  )
}
