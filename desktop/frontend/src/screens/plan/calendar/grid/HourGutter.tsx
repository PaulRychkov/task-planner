import { minutesToTime } from '../../../../lib/dates'
import { cn } from '../../../../ui'
import { GUTTER_CLASS, heightOf, topOf, type GridScale } from './scale'

interface HourGutterProps {
  scale: GridScale
  marker: number | null
  moving?: boolean
}

const CLASH_MINUTES = 14

export function HourGutter({ scale, marker, moving }: HourGutterProps) {
  const hours = Array.from({ length: scale.last - scale.first - 1 }, (_, i) => scale.first + i + 1)
  return (
    <div className={cn('relative', GUTTER_CLASS)} style={{ height: heightOf(scale) }} aria-hidden>
      {hours.map((hour) => (
        <span
          key={hour}
          className={cn(
            'absolute right-1.5 -translate-y-1/2 text-caption tabular-nums text-muted',
            marker !== null && Math.abs(marker - hour * 60) < CLASH_MINUTES && 'invisible',
          )}
          style={{ top: topOf(scale, hour * 60) }}
        >
          {minutesToTime(hour * 60)}
        </span>
      ))}
      {marker !== null && (
        <span
          data-testid="time-marker"
          className={cn(
            'absolute right-0.5 -translate-y-1/2 rounded-md px-1 text-caption font-semibold tabular-nums text-white',
            moving ? 'bg-accent' : 'bg-ink',
          )}
          style={{ top: topOf(scale, marker) }}
        >
          {minutesToTime(marker)}
        </span>
      )}
    </div>
  )
}
