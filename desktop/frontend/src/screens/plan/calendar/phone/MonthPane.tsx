import { useLayoutEffect, useRef, useState } from 'react'
import { WEEKDAYS_SHORT, addMonths, fromISO, monthGrid, sameMonth, startOfMonth } from '../../../../lib/dates'
import { byDayOrder, isOpen, isOverdue, isTimed, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import type { DaySummary } from '../../../../wellness'
import { useTextMetrics } from '../grid/scale'
import { dayLabel, dayMark, notable } from '../marks'
import { workoutFacts } from './dayFacts'
import { Pages } from './Pages'
import type { RangeData } from './useRangeData'
import { useSwipe, type Direction } from './useSwipe'

interface MonthPaneProps {
  selected: string
  today: string
  data: RangeData
  byDate: Map<string, Occurrence[]>
  sport: boolean
  onShift: (direction: Direction) => void
  onDrill: (date: string) => void
}

interface Entry {
  key: string
  text: string
  label: string
  tone: string
}

const NUMBER_PX = 28
const ENTRY_GAP_PX = 2

const WORKOUT_TONE = {
  done: 'bg-success/25 text-ink',
  skipped: 'bg-fill text-muted line-through',
  planned: 'bg-surface text-ink ring-1 ring-inset ring-success',
}

const WORKOUT_STATE = { done: 'выполнена', skipped: 'пропущена', planned: 'по плану' }

function workoutEntry(date: string, today: string, summary?: DaySummary): Entry[] {
  const workout = workoutFacts(date, today, summary)
  if (!workout || workout.state === 'none') return []
  const label = `${workout.short}, тренировка ${WORKOUT_STATE[workout.state]}`
  return [{ key: 'workout', text: workout.short, label, tone: WORKOUT_TONE[workout.state] }]
}

function taskTone(o: Occurrence, today: string): string {
  if (o.status === 'skipped') return 'bg-fill text-muted line-through'
  if (isOverdue(o, today)) return 'bg-danger/10 text-ink ring-1 ring-inset ring-danger'
  const closed = !isOpen(o)
  if (isTimed(o)) return closed || o.date < today ? 'bg-light/30 text-ink2' : 'bg-accent text-white'
  return closed ? 'bg-bright/10 text-ink2' : 'bg-bright/25 text-ink'
}

const inCellOrder = (a: Occurrence, b: Occurrence): number =>
  Number(!isOpen(a)) - Number(!isOpen(b)) || Number(!isTimed(a)) - Number(!isTimed(b)) || byDayOrder(a, b)

function taskEntries(items: Occurrence[], today: string): Entry[] {
  return notable(items)
    .sort(inCellOrder)
    .map((o) => ({ key: o.id, text: titleOf(o), label: titleOf(o), tone: taskTone(o, today) }))
}

function weeksOf(month: string): string[][] {
  const cells = monthGrid(month)
  return Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7)).filter((week) => week.some((date) => sameMonth(date, month)))
}

function Entries({ entries, room, height, dim }: { entries: Entry[]; room: number; height: number; dim: boolean }) {
  const overflow = entries.length > room
  const shown = overflow ? entries.slice(0, Math.max(0, room - 1)) : entries
  const line = { height, lineHeight: `${height}px` }
  return (
    <span className={cn('mt-0.5 flex min-w-0 flex-col', dim && 'opacity-50')} style={{ gap: ENTRY_GAP_PX }}>
      {shown.map((entry) => (
        <span
          key={entry.key}
          data-entry
          className={cn('block min-w-0 shrink-0 overflow-hidden whitespace-nowrap rounded px-0.5 text-left text-[calc(11px*var(--fs,1))] font-medium tracking-tight', entry.tone)}
          style={line}
        >
          {entry.text}
        </span>
      ))}
      {overflow && (
        <span className="truncate px-0.5 text-left text-[calc(11px*var(--fs,1))] font-semibold text-muted" style={line}>
          ещё {entries.length - shown.length}
        </span>
      )}
    </span>
  )
}

function MonthPage({ month, live, selected, today, data, byDate, sport, onDrill }: Omit<MonthPaneProps, 'onShift'> & { month: string; live: boolean }) {
  const weeks = weeksOf(month)
  const { linePx } = useTextMetrics()
  const entryPx = Math.ceil(linePx) - 1
  const page = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(3)

  useLayoutEffect(() => {
    const node = page.current
    if (!node) return
    const measure = () => {
      const cell = node.clientHeight / weeks.length
      setRoom(Math.max(1, Math.floor((cell - NUMBER_PX) / (entryPx + ENTRY_GAP_PX))))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return () => observer.disconnect()
  }, [weeks.length, entryPx])

  return (
    <div ref={page} className="grid h-full grid-cols-7" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.flat().map((date, index) => {
        const items = byDate.get(date) ?? []
        const summary = data.summaries.get(date)
        const inMonth = sameMonth(date, month)
        const entries = [...(sport ? workoutEntry(date, today, summary) : []), ...taskEntries(items, today)]
        return (
          <button
            key={date}
            type="button"
            data-testid={live ? `cell-${date}` : undefined}
            data-state={dayMark(items, summary)}
            tabIndex={live ? undefined : -1}
            aria-label={[dayLabel(date, items), ...entries.map((e) => e.label)].join(', ')}
            aria-current={date === today ? 'date' : undefined}
            onClick={() => onDrill(date)}
            className={cn(
              'flex min-h-0 min-w-0 flex-col items-stretch justify-start overflow-hidden border-b border-hairline px-px pt-0.5 active:bg-fill',
              index % 7 !== 0 && 'border-l',
              date === selected && date !== today && 'bg-canvas',
            )}
          >
            <span
              className={cn(
                'mx-auto flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 text-secondary tabular-nums',
                date === today ? 'bg-accent font-semibold text-white' : inMonth ? 'text-ink' : 'text-muted',
              )}
            >
              {fromISO(date).getDate()}
            </span>
            <Entries entries={entries} room={room} height={entryPx} dim={!inMonth} />
          </button>
        )
      })}
    </div>
  )
}

export function MonthPane({ onShift, ...rest }: MonthPaneProps) {
  const surface = useSwipe(onShift)
  const month = startOfMonth(rest.selected)
  return (
    <div ref={surface} data-testid="month-grid" role="group" aria-label="Месяц" className="flex min-h-0 grow touch-pan-y select-none flex-col bg-surface">
      <div className="grid shrink-0 grid-cols-7 border-b border-hairline">
        {WEEKDAYS_SHORT.map((label, index) => (
          <span key={label} className={cn('py-1 text-center text-caption', index > 4 ? 'text-ink2' : 'text-muted')}>
            {label}
          </span>
        ))}
      </div>
      <Pages anchors={[addMonths(month, -1), month, addMonths(month, 1)]} className="min-h-0 grow">
        {({ anchor, live }) => <MonthPage {...rest} month={anchor} live={live} />}
      </Pages>
    </div>
  )
}
