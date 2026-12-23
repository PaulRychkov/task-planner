import { WEEKDAYS_SHORT, fromISO } from '../../../lib/dates'
import { duration } from '../../../lib/format'
import { durationOf, goalMinutes, isGoal, isOpen, isTimed, startOf, titleOf } from '../../../lib/occurrences'
import { useNowMinutes } from '../../../lib/useToday'
import type { Occurrence } from '../../../types'
import { cn } from '../../../ui'
import { HourColumn } from './grid/HourColumn'
import { HourGutter } from './grid/HourGutter'
import { SLOT_MINUTES, useTextMetrics, type GridScale } from './grid/scale'

interface TimeGridProps {
  dates: string[]
  today: string
  byDate: Map<string, Occurrence[]>
  onOpen: (occurrence: Occurrence) => void
}

const HOUR_PX = 56
const FIRST_HOUR = 6
const LAST_HOUR = 22

function hourRange(timed: Occurrence[]): { first: number; last: number } {
  const starts = timed.map((o) => Math.floor(startOf(o)! / 60))
  const ends = timed.map((o) => Math.min(24, Math.ceil((startOf(o)! + Math.max(SLOT_MINUTES, durationOf(o))) / 60)))
  return { first: Math.min(FIRST_HOUR, ...starts), last: Math.max(LAST_HOUR, ...ends) }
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
  const now = useNowMinutes()
  const metrics = useTextMetrics()
  const timedByDate = new Map(dates.map((date) => [date, (byDate.get(date) ?? []).filter(isTimed)]))
  const { first, last } = hourRange([...timedByDate.values()].flat())
  const scale: GridScale = { ...metrics, hourPx: HOUR_PX, first, last, shortestMinutes: SLOT_MINUTES }
  const cols = { gridTemplateColumns: `${metrics.gutterPx}px repeat(${dates.length}, minmax(0, 1fr))` }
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
      <div className="flex">
        <HourGutter scale={scale} marker={todayShown ? now : null} />
        {dates.map((date) => (
          <HourColumn key={date} date={date} today={today} now={now} items={timedByDate.get(date) ?? []} scale={scale} compact live onOpen={onOpen} />
        ))}
      </div>
    </div>
  )
}
