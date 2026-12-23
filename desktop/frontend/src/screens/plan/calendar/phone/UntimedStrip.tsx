import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Dumbbell, Utensils } from 'lucide-react'
import { isOpen, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import type { DayFacts, WorkoutFacts } from './dayFacts'

export interface StripActions {
  onOpen: (occurrence: Occurrence) => void
  onComplete: (occurrence: Occurrence) => void
  onRecords: (date: string, part: 'sport' | 'nutrition') => void
  onDay: (date: string) => void
}

interface UntimedStripProps extends StripActions {
  date: string
  facts: DayFacts
  live: boolean
}

const LEVELS = [0, 1, 2, 3] as const
const SHRINK: Level = 3

type Level = (typeof LEVELS)[number]

interface Chip {
  key: string
  pinned: boolean
  node: (live: boolean, level: Level) => ReactNode
}

const ROWS = 2
const GAP_PX = 6
const FLEX_BASIS_PX = 132

const HIT = 'flex h-11 min-w-11 items-center'
const PILL = 'flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-lg px-2 text-[calc(13px*var(--fs,1))] leading-tight'

const WORKOUT: Record<WorkoutFacts['state'], string> = {
  done: 'bg-[#E7F6F1] text-ink',
  skipped: 'bg-fill text-muted line-through',
  planned: 'border border-bright bg-surface text-ink',
  none: 'border border-dashed border-slate-300 bg-surface text-muted',
}

function TaskChip({ occurrence, live, onOpen, onComplete }: { occurrence: Occurrence; live: boolean; onOpen: () => void; onComplete: () => void }) {
  const completed = occurrence.status === 'completed'
  const open = isOpen(occurrence)
  return (
    <span className="flex h-11 max-w-[190px] items-center">
      <span className="flex h-8 min-w-0 items-center rounded-lg border border-hairline bg-surface">
        <button
          type="button"
          data-testid={live ? 'occurrence-done' : undefined}
          aria-label={completed ? `Выполнено: ${titleOf(occurrence)}` : `Выполнить: ${titleOf(occurrence)}`}
          aria-pressed={completed}
          disabled={!(open || completed)}
          onClick={onComplete}
          className="flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border-2', completed ? 'border-accent bg-accent text-white' : open ? 'border-muted' : 'border-hairline')}>
            {completed && <Check size={14} strokeWidth={3} aria-hidden />}
          </span>
        </button>
        <button type="button" onClick={onOpen} data-testid={live ? 'strip-task' : undefined} className="-ml-1.5 flex h-11 min-w-11 items-center pr-2 text-left">
          <span className={cn('truncate text-[calc(13px*var(--fs,1))]', !open && 'text-muted line-through')}>{titleOf(occurrence)}</span>
        </button>
      </span>
    </span>
  )
}

function chipsOf({ date, facts, onOpen, onComplete, onRecords, onDay }: Omit<UntimedStripProps, 'live'>): Chip[] {
  const chips: Chip[] = facts.tasks.map((o) => ({
    key: o.id,
    pinned: false,
    node: (live) => <TaskChip occurrence={o} live={live} onOpen={() => onOpen(o)} onComplete={() => onComplete(o)} />,
  }))
  const goals = facts.goals
  if (goals) {
    chips.push({
      key: 'goals',
      pinned: true,
      node: (live, level) => (
        <button
          type="button"
          data-testid={live ? 'goals-chip' : undefined}
          aria-label={goals.text}
          onClick={() => (goals.items.length === 1 ? onOpen(goals.items[0]) : onDay(date))}
          className={HIT}
        >
          <span className={cn(PILL, 'bg-tint text-ink')}>
            <span className="truncate">{level >= 2 ? goals.brief : goals.text}</span>
          </span>
        </button>
      ),
    })
  }
  const food = facts.food
  if (food) {
    chips.push({
      key: 'food',
      pinned: true,
      node: (live, level) => (
        <button type="button" data-testid={live ? 'food-chip' : undefined} aria-label={food.text} onClick={() => onRecords(date, 'nutrition')} className={HIT}>
          <span className={cn(PILL, food.eaten ? 'bg-fill text-ink' : 'border border-dashed border-slate-300 bg-surface text-muted')}>
            <Utensils size={14} className="shrink-0 text-ink2" aria-hidden />
            <span className="truncate">{level >= 1 && food.eaten ? food.short : food.text}</span>
          </span>
        </button>
      ),
    })
  }
  const workout = facts.workout
  if (workout) {
    chips.push({
      key: 'workout',
      pinned: true,
      node: (live) => (
        <button type="button" data-testid={live ? 'workout-chip' : undefined} data-state={workout.state} onClick={() => onRecords(date, 'sport')} className={cn(HIT, 'w-full')}>
          <span className={cn(PILL, WORKOUT[workout.state])}>
            {workout.state === 'done' ? (
              <Check size={14} strokeWidth={3} className="shrink-0 text-success" aria-hidden />
            ) : (
              <Dumbbell size={14} className="shrink-0 text-ink2" aria-hidden />
            )}
            <span className="truncate">{workout.text}</span>
          </span>
        </button>
      ),
    })
  }
  return chips
}

function rowsNeeded(widths: number[], room: number): number {
  let rows = 1
  let used = 0
  for (const width of widths) {
    const next = used === 0 ? width : used + GAP_PX + width
    if (next > room && used > 0) {
      rows += 1
      used = width
    } else {
      used = next
    }
  }
  return rows
}

export function UntimedStrip(props: UntimedStripProps) {
  const chips = chipsOf(props)
  const tasks = chips.filter((c) => !c.pinned)
  const pinned = chips.filter((c) => c.pinned)
  const ruler = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ count: number; level: Level }>({ count: tasks.length, level: 0 })
  const signature = chips.map((c) => c.key).join() + props.facts.tasks.map(titleOf).join() + [props.facts.goals?.text, props.facts.food?.text, props.facts.workout?.text].join()

  useLayoutEffect(() => {
    const node = ruler.current
    if (!node) return
    const width = (key: string) => node.querySelector<HTMLElement>(`[data-chip="${key}"]`)?.offsetWidth ?? 0
    const rows = (count: number, level: Level) =>
      rowsNeeded(
        [
          ...tasks.slice(0, count).map((c) => width(c.key)),
          ...(count < tasks.length ? [width('more')] : []),
          ...pinned.map((c) => (c.key === 'workout' && level === SHRINK ? Math.min(width(`${c.key}@${level}`), FLEX_BASIS_PX) : width(`${c.key}@${level}`))),
        ],
        node.clientWidth,
      )
    const measure = () => {
      let best: { count: number; level: Level } = { count: -1, level: SHRINK }
      for (const level of LEVELS) {
        let count = tasks.length
        while (count > 0 && rows(count, level) > ROWS) count -= 1
        if (rows(count, level) <= ROWS && count > best.count) best = { count, level }
      }
      setFit({ count: Math.max(0, best.count), level: best.level })
    }
    const observer = new ResizeObserver(measure)
    for (const element of [node, ...node.children]) observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [signature])

  const hidden = tasks.length - Math.min(fit.count, tasks.length)
  const more = (count: number, live: boolean) => (
    <button type="button" data-testid={live ? 'strip-more' : undefined} onClick={() => props.onDay(props.date)} className={HIT}>
      <span className={cn(PILL, 'bg-fill font-semibold text-ink2')}>ещё {count}</span>
    </button>
  )

  if (chips.length === 0) return props.facts.pending ? <div aria-hidden className="h-12" /> : null
  return (
    <div className="relative px-2">
      <div ref={ruler} aria-hidden {...{ inert: '' }} className="pointer-events-none invisible absolute inset-x-2 top-0 h-0 overflow-hidden">
        {tasks.map((c) => (
          <div key={c.key} data-chip={c.key} className="w-max max-w-full">
            {c.node(false, 0)}
          </div>
        ))}
        {LEVELS.map((level) =>
          pinned.map((c) => (
            <div key={`${c.key}@${level}`} data-chip={`${c.key}@${level}`} className="w-max max-w-full">
              {c.node(false, level)}
            </div>
          )),
        )}
        <div data-chip="more" className="w-max">
          {more(99, false)}
        </div>
      </div>
      <div data-testid={props.live ? 'untimed-strip' : undefined} className="flex min-h-12 flex-wrap content-center items-center gap-x-1.5 py-0.5">
        {tasks.slice(0, fit.count).map((c) => (
          <div key={c.key} className="min-w-0 max-w-full">
            {c.node(props.live, 0)}
          </div>
        ))}
        {hidden > 0 && more(hidden, props.live)}
        {pinned.map((c) => (
          <div key={c.key} className={cn('min-w-0 max-w-full', c.key === 'workout' && fit.level === SHRINK && 'max-w-max flex-[1_1_132px]')}>
            {c.node(props.live, fit.level)}
          </div>
        ))}
      </div>
    </div>
  )
}
