import { cn } from './cn'

interface ProgressProps {
  value: number
  target: number
  tone?: 'plain' | 'ok' | 'bad'
  label?: string
  thin?: boolean
  track?: 'hairline' | 'surface'
}

export function Progress({ value, target, tone = 'plain', label, thin, track = 'hairline' }: ProgressProps) {
  const share = target > 0 ? Math.min(100, Math.max(0, (value / target) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={Math.min(value, target)}
      className={cn('w-full overflow-hidden rounded-full', track === 'surface' ? 'bg-surface' : 'bg-hairline', thin ? 'h-1' : 'h-2')}
    >
      <div
        className={cn('h-full rounded-full', tone === 'bad' ? 'bg-danger' : tone === 'ok' ? 'bg-success' : 'bg-bright')}
        style={{ width: `${share}%` }}
      />
    </div>
  )
}
