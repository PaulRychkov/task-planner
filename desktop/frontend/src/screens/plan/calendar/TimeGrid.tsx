import { useEffect, useState } from 'react'
import { WEEKDAYS_SHORT, fromISO, minutesToTime, nowMinutes } from '../../../lib/dates'
import { placeSpans } from '../../../lib/overlap'
import { duration } from '../../../lib/format'
import { goalMinutes, isGoal, isOpen, isTimed, startOf, titleOf } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import { useFittingLines } from './useFittingLines'

interface TimeGridProps {
  dates: string[]
  today: string
  byDate: Map<string, Occurrence[]>
  onOpen: (occurrence: Occurrence) => void
}

const HOUR_PX = 56
const MIN_BLOCK_MINUTES = 30
const DEFAULT_MINUTES = 30
const FIRST_HOUR = 6
const LAST_HOUR = 22

const endOf = (o: Occurrence): number => startOf(o)! + Math.max(MIN_BLOCK_MINUTES, o.task?.estimated_duration_minutes ?? DEFAULT_MINUTES)

function hourRange(timed: Occurrence[]): { first: number; last: number } {
  const starts = timed.map((o) => Math.floor(startOf(o)! / 60))
  const ends = timed.map((o) => Math.min(24, Math.ceil(endOf(o) / 60)))
  return { first: Math.min(FIRST_HOUR, ...starts), last: Math.max(LAST_HOUR, ...ends) }
}

function useNow(): number {
  const [now, setNow] = useState(nowMinutes)
  useEffect(() => {
    const timer = setInterval(() => setNow(nowMinutes()), 30000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function Block({ occurrence, column, columns, first, onOpen }: { occurrence: Occurrence; column: number; columns: number; first: number; onOpen: () => void }) {
  const start = startOf(occurrence)!
  const open = isOpen(occurrence)
  const height = ((endOf(occurrence) - start) / 60) * HOUR_PX - 2
  const [ref, lines] = useFittingLines(height)
  return (
    <button
      ref={ref}
      type="button"
      data-testid="time-block"
      onClick={onOpen}
      className={cn(
        'absolute overflow-hidden rounded-lg border-l-4 px-1.5 py-1 text-left text-caption',
        open ? 'border-bright bg-tint text-ink' : 'border-hairline bg-fill text-ink2',
      )}
      style={{
        top: ((start - first * 60) / 60) * HOUR_PX,
        height,
        left: `calc(${(column / columns) * 100}% + 1px)`,
        width: `calc(${100 / columns}% - 2px)`,
      }}
    >
      <span className="overflow-hidden break-words font-medium" style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }}>
        <span className="font-normal tabular-nums">{minutesToTime(start)}</span> {titleOf(occurrence)}
      </span>
    </button>
  )
}

function UntimedChips({ items, onOpen }: { items: Occurrence[]; onOpen: (occurrence: Occurrence) => void }) {
  const goals = items.filter(isGoal)
  const others = items.filter((o) => !isGoal(o))
  if (items.length === 0) return null
  return (
    <div className="mt-1 space-y-1">
      {others.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onOpen(o)}
          className={cn('block w-full truncate rounded-md px-1.5 py-1 text-left text-caption', isOpen(o) ? 'bg-tint text-ink' : 'bg-fill text-ink2')}
        >
          {titleOf(o)}
        </button>
      ))}
      {goals.length > 0 && (
        <button
          type="button"
          data-testid="goals-chip"
          onClick={() => onOpen(goals[0])}
          className="block w-full truncate rounded-md bg-fill px-1.5 py-1 text-left text-caption text-ink2"
        >
          Цели · {duration(goals.reduce((sum, o) => sum + goalMinutes(o), 0))}
        </button>
      )}
    </div>
  )
}

export function TimeGrid({ dates, today, byDate, onOpen }: TimeGridProps) {
  const now = useNow()
  const timedByDate = new Map(dates.map((date) => [date, (byDate.get(date) ?? []).filter(isTimed)]))
  const { first, last } = hourRange([...timedByDate.values()].flat())
  const hours = Array.from({ length: last - first }, (_, i) => first + i)
  const height = (last - first) * HOUR_PX
  const cols = { gridTemplateColumns: `3rem repeat(${dates.length}, minmax(0, 1fr))` }
  const todayShown = dates.includes(today) && now >= first * 60 && now <= last * 60

  return (
    <div data-testid="time-grid" className="overflow-hidden rounded-xl border border-hairline bg-surface">
      <div className="grid border-b border-hairline" style={cols}>
        <span />
        {dates.map((date) => (
          <div key={date} className="min-w-0 border-l border-hairline px-2 py-2">
            <p className="text-caption text-muted">{WEEKDAYS_SHORT[(fromISO(date).getDay() + 6) % 7]}</p>
            <p className={cn('text-section tabular-nums', date === today ? 'font-semibold text-accent' : 'text-ink')}>{fromISO(date).getDate()}</p>
            <UntimedChips items={(byDate.get(date) ?? []).filter((o) => !isTimed(o))} onOpen={onOpen} />
          </div>
        ))}
      </div>
      <div className="relative grid" style={{ ...cols, height }}>
        <div className="relative">
          {hours.map((hour) => (
            <span key={hour} className="absolute right-2 -translate-y-1/2 text-caption tabular-nums text-muted" style={{ top: (hour - first) * HOUR_PX, display: hour === first ? 'none' : undefined }}>
              {String(hour).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {dates.map((date) => {
          const timed = timedByDate.get(date) ?? []
          const placed = placeSpans(timed.map((o) => ({ id: o.id, start: startOf(o)!, end: endOf(o) })))
          return (
            <div key={date} className="relative border-l border-hairline" data-testid={`time-column-${date}`}>
              {hours.slice(1).map((hour) => (
                <span key={hour} className="absolute inset-x-0 border-t border-hairline" style={{ top: (hour - first) * HOUR_PX }} aria-hidden />
              ))}
              {placed.map((p) => {
                const occurrence = timed.find((o) => o.id === p.id)!
                return <Block key={p.id} occurrence={occurrence} column={p.column} columns={p.columns} first={first} onOpen={() => onOpen(occurrence)} />
              })}
            </div>
          )
        })}
        {todayShown && (
          <span
            data-testid="now-line"
            aria-hidden
            className="pointer-events-none absolute right-0 z-10 h-0.5 bg-accent"
            style={{ top: ((now - first * 60) / 60) * HOUR_PX, left: '3rem' }}
          >
            <span className="absolute -left-1 -top-[3px] h-2 w-2 rounded-full bg-accent" />
          </span>
        )}
      </div>
    </div>
  )
}
