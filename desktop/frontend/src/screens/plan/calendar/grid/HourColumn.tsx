import { useMemo, type MouseEvent } from 'react'
import { dayMonth, minutesToTime } from '../../../../lib/dates'
import { durationOf, startOf, titleOf } from '../../../../lib/occurrences'
import { layoutSpans } from '../../../../lib/overlap'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import { blockHeight, TimeBlock, type PressBlock } from './TimeBlock'
import { DAY_MINUTES, SLOT_MINUTES, heightOf, minutesAt, rangeText, topOf, type GridScale } from './scale'

export interface Lifted {
  id: string
  date: string
  start: number
}

interface HourColumnProps {
  date: string
  today: string
  now: number
  items: Occurrence[]
  scale: GridScale
  compact: boolean
  live: boolean
  loading?: boolean
  draft?: number | null
  lifted?: Lifted | null
  onOpen: (occurrence: Occurrence) => void
  onSlot?: (date: string, start: number) => void
  onPress?: PressBlock
}

const SKELETON = Array.from({ length: 8 }, (_, i): [number, number] => [(i * 3 + 1) * 60, i % 2 === 0 ? 60 : 90])

const endOf = (o: Occurrence, scale: GridScale): number => startOf(o)! + Math.max(scale.shortestMinutes, durationOf(o) || SLOT_MINUTES)

export function HourColumn({ date, today, now, items, scale, compact, live, loading, draft, lifted, onOpen, onSlot, onPress }: HourColumnProps) {
  const placed = useMemo(() => {
    const byId = new Map(items.map((o) => [o.id, o]))
    return layoutSpans(items.map((o) => ({ id: o.id, start: startOf(o)!, end: endOf(o, scale) }))).map((p) => ({
      placed: p,
      occurrence: byId.get(p.id)!,
    }))
  }, [items, scale])

  const dragged = lifted && lifted.date === date ? items.find((o) => o.id === lifted.id) : undefined

  const slot = (event: MouseEvent<HTMLDivElement>) => {
    if (!onSlot || event.target !== event.currentTarget) return
    const minutes = minutesAt(scale, event.clientY - event.currentTarget.getBoundingClientRect().top)
    const start = Math.floor(minutes / SLOT_MINUTES) * SLOT_MINUTES
    onSlot(date, Math.max(0, Math.min(DAY_MINUTES - SLOT_MINUTES, start)))
  }

  return (
    <div
      data-testid={live ? `time-column-${date}` : undefined}
      role="group"
      aria-label={onSlot ? `${dayMonth(date)}. Нажмите на время, чтобы добавить событие` : dayMonth(date)}
      onClick={slot}
      className={cn('relative min-w-0 flex-1 border-l border-hairline', onSlot && 'cursor-pointer')}
      style={{
        height: heightOf(scale),
        backgroundImage: 'linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)',
        backgroundSize: `100% ${scale.hourPx}px`,
      }}
    >
      {loading &&
        SKELETON.map(([from, length]) => (
          <span
            key={from}
            data-testid={live ? 'grid-skeleton' : undefined}
            aria-hidden
            className="absolute inset-x-1 animate-pulse rounded-lg bg-fill"
            style={{ top: topOf(scale, from), height: (length / 60) * scale.hourPx }}
          />
        ))}
      {date === today && (
        <span
          data-testid={live ? 'now-line' : undefined}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-ink"
          style={{ top: topOf(scale, now) - 1 }}
        />
      )}
      {placed.map(({ placed: p, occurrence }) => {
        const start = startOf(occurrence)!
        const end = start + durationOf(occurrence)
        return (
          <TimeBlock
            key={occurrence.id}
            occurrence={occurrence}
            placed={p}
            scale={scale}
            compact={compact}
            live={live}
            past={date < today || (date === today && Math.max(end, start + 1) <= now)}
            current={date === today && start <= now && now < end}
            lifted={lifted?.id === occurrence.id && lifted.date === date}
            onOpen={onOpen}
            onPress={onPress}
          />
        )
      })}
      {draft !== undefined && draft !== null && (
        <div
          data-testid="draft-block"
          className="pointer-events-none absolute inset-x-0.5 z-20 flex animate-fade-in items-center overflow-hidden rounded-lg border-2 border-dashed border-accent bg-surface px-1.5 text-caption font-semibold text-accent"
          style={{ top: topOf(scale, draft), height: blockHeight(scale, draft, SLOT_MINUTES, null) }}
        >
          <span className="truncate tabular-nums">
            {!compact && 'Новое событие · '}
            {compact ? minutesToTime(draft) : rangeText(draft, SLOT_MINUTES)}
          </span>
        </div>
      )}
      {dragged && lifted && (
        <div
          data-testid="drag-ghost"
          className="pointer-events-none absolute inset-x-0.5 z-30 flex flex-col overflow-hidden rounded-lg bg-accent px-1.5 py-0.5 text-caption text-white shadow-float"
          style={{ top: topOf(scale, lifted.start), height: Math.max(scale.linePx * 2 + 4, ((durationOf(dragged) || SLOT_MINUTES) / 60) * scale.hourPx - 2) }}
        >
          <span className="truncate font-semibold tabular-nums">{compact ? minutesToTime(lifted.start) : rangeText(lifted.start, durationOf(dragged))}</span>
          <span className="truncate">{titleOf(dragged)}</span>
        </div>
      )}
      {date === today && (
        <span aria-hidden className="pointer-events-none absolute -left-1 z-20 h-2 w-2 rounded-full bg-ink" style={{ top: topOf(scale, now) - 4 }} />
      )}
    </div>
  )
}
