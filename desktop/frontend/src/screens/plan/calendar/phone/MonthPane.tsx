import { useLayoutEffect, useRef, useState } from 'react'
import { WEEKDAYS_SHORT, addMonths, fromISO, monthGrid, sameMonth, startOfMonth } from '../../../../lib/dates'
import { isOpen, isTimed, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import type { DaySummary } from '../../../../wellness'
import { clampLines, useTextMetrics } from '../grid/scale'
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
const ENTRY_RATIO = 0.9
const MAX_ENTRY_LINES = 3
const ONE_LINE_LETTERS = 6

function workoutEntry(date: string, today: string, summary?: DaySummary): Entry[] {
  const workout = workoutFacts(date, today, summary)
  if (!workout || workout.state === 'none') return []
  const tone =
    workout.state === 'done'
      ? 'bg-[#D7F2E9] font-semibold text-ink'
      : workout.state === 'skipped'
        ? 'bg-fill text-muted line-through'
        : 'bg-surface text-ink ring-1 ring-inset ring-bright'
  const state = { done: 'выполнена', skipped: 'пропущена', planned: 'по плану' }[workout.state]
  return [{ key: 'workout', text: workout.short, label: `${workout.short}, тренировка ${state}`, tone }]
}

function taskEntries(items: Occurrence[]): Entry[] {
  return notable(items)
    .sort((a, b) => Number(!isTimed(a)) - Number(!isTimed(b)))
    .map((o) => ({ key: o.id, text: titleOf(o), label: titleOf(o), tone: isOpen(o) ? 'bg-tint-press text-ink' : 'bg-fill text-muted line-through' }))
}

function weeksOf(month: string): string[][] {
  const cells = monthGrid(month)
  return Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7)).filter((week) => week.some((date) => sameMonth(date, month)))
}

function Entries({ entries, room, dim }: { entries: Entry[]; room: number; dim: boolean }) {
  const overflow = entries.length > room
  const shown = overflow ? entries.slice(0, Math.max(0, room - 1)) : entries
  let spare = overflow ? 0 : room - entries.length
  const lines = new Map(shown.map((entry) => [entry.key, 1]))
  const longest = [...shown].sort((a, b) => b.text.length - a.text.length).filter((entry) => entry.text.length > ONE_LINE_LETTERS)
  for (let line = 2; line <= MAX_ENTRY_LINES; line++)
    for (const entry of longest) {
      if (spare <= 0) break
      lines.set(entry.key, line)
      spare -= 1
    }
  return (
    <span className={cn('mt-0.5 flex min-w-0 flex-col', dim && 'opacity-50')} style={{ gap: ENTRY_GAP_PX }}>
      {shown.map((entry) => {
        const count = lines.get(entry.key)!
        return (
          <span
            key={entry.key}
            className={cn(
              'min-w-0 shrink-0 overflow-hidden rounded px-px text-left text-[calc(11px*var(--fs,1))] leading-[1.3] tracking-tight',
              count > 1 ? 'hyphens-auto break-words' : 'block whitespace-nowrap',
              entry.tone,
            )}
            style={count > 1 ? clampLines(count) : undefined}
          >
            {entry.text}
          </span>
        )
      })}
      {overflow && <span className="px-0.5 text-left text-[calc(11px*var(--fs,1))] leading-[1.3] text-muted">+{entries.length - shown.length}</span>}
    </span>
  )
}

function MonthPage({ month, live, selected, today, data, byDate, sport, onDrill }: Omit<MonthPaneProps, 'onShift'> & { month: string; live: boolean }) {
  const weeks = weeksOf(month)
  const { linePx } = useTextMetrics()
  const page = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(3)

  useLayoutEffect(() => {
    const node = page.current
    if (!node) return
    const measure = () => {
      const cell = node.clientHeight / weeks.length
      setRoom(Math.max(1, Math.floor((cell - NUMBER_PX) / (linePx * ENTRY_RATIO + ENTRY_GAP_PX))))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return () => observer.disconnect()
  }, [weeks.length, linePx])

  return (
    <div ref={page} className="grid h-full grid-cols-7" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.flat().map((date, index) => {
        const items = byDate.get(date) ?? []
        const summary = data.summaries.get(date)
        const inMonth = sameMonth(date, month)
        const entries = [...(sport ? workoutEntry(date, today, summary) : []), ...taskEntries(items)]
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
            <Entries entries={entries} room={room} dim={!inMonth} />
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
