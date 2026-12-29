import { cn } from './cn'

interface ProgressProps {
  value: number
  target: number
  tone?: 'plain' | 'ok' | 'bad'
  label?: string
  thin?: boolean
  track?: 'hairline' | 'surface' | 'inverse'
  color?: string
}

const TRACKS = { hairline: 'bg-hairline', surface: 'bg-surface', inverse: 'bg-white/30' }

export function Progress({ value, target, tone = 'plain', label, thin, track = 'hairline', color }: ProgressProps) {
  const share = target > 0 ? Math.min(100, Math.max(0, (value / target) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={Math.min(value, target)}
      className={cn('w-full overflow-hidden rounded-full', TRACKS[track], thin ? 'h-1' : 'h-2')}
    >
      <div
        className={cn('h-full rounded-full', track === 'inverse' ? 'bg-white' : tone === 'bad' ? 'bg-danger' : tone === 'ok' ? 'bg-success' : 'bg-bright')}
        style={{ width: `${share}%`, backgroundColor: color }}
      />
    </div>
  )
}
