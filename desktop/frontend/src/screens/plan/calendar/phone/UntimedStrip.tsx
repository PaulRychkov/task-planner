import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Target, Utensils } from 'lucide-react'
import { TopicDot } from '../../../../components/Meta'
import { count as counted } from '../../../../lib/format'
import { isOpen, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { Barbell, cn } from '../../../../ui'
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
  rows?: number
}

const LEVELS = [0, 1, 2, 3, 4] as const

type Level = (typeof LEVELS)[number]

const SHRINK: Level = 3
const TINY: Level = 4

interface Chip {
  key: string
  pinned: boolean
  node: (live: boolean, level: Level) => ReactNode
}

const GAP_PX = 6
const TASK_BASIS_PX = 124
const WORKOUT_BASIS_PX = 92

const HIT = 'flex h-11 min-w-11 items-center'
const PILL = 'flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-xl px-2 text-[calc(13px*var(--fs,1))] leading-tight'

const WORKOUT: Record<WorkoutFacts['state'], string> = {
  done: 'bg-[#E7F6F1] text-ink',
  skipped: 'bg-fill text-muted line-through',
  planned: 'border border-bright bg-surface text-ink',
}

function TaskChip({ occurrence, live, wrap, alone, onOpen, onComplete }: { occurrence: Occurrence; live: boolean; wrap: boolean; alone: boolean; onOpen: () => void; onComplete: () => void }) {
  const completed = occurrence.status === 'completed'
  const open = isOpen(occurrence)
  return (
    <span className={cn('flex min-h-11 min-w-0 items-center', wrap ? 'max-w-full py-1.5' : alone ? 'max-w-full' : 'max-w-[220px]')}>
      <span className={cn('flex min-w-0 items-center rounded-xl border border-hairline bg-surface', wrap ? 'min-h-8' : 'h-8')}>
        <button
          type="button"
          data-testid={live ? 'occurrence-done' : undefined}
          aria-label={completed ? `Выполнено: ${titleOf(occurrence)}` : `Выполнить: ${titleOf(occurrence)}`}
          aria-pressed={completed}
          disabled={!(open || completed)}
          onClick={onComplete}
          className={cn('flex h-11 w-11 shrink-0 items-center justify-center', wrap && '-my-1.5')}
        >
          <span className={cn('flex h-5 w-5 items-center justify-center rounded-full border-2', completed ? 'border-accent bg-accent text-white' : open ? 'border-muted' : 'border-hairline')}>
            {completed && <Check size={14} strokeWidth={3} aria-hidden />}
          </span>
        </button>
        <button type="button" onClick={onOpen} data-testid={live ? 'strip-task' : undefined} className={cn('-ml-1.5 flex min-h-11 min-w-11 items-center gap-1.5 pr-2 text-left', wrap && '-my-1.5 py-1.5')}>
          <TopicDot topicId={occurrence.task?.topic_id} />
          <span className={cn('text-[calc(13px*var(--fs,1))]', wrap ? 'line-clamp-2 break-words leading-tight' : 'truncate', !open && 'text-muted line-through')}>{titleOf(occurrence)}</span>
        </button>
      </span>
    </span>
  )
}

function chipsOf({ date, facts, rows = 1, onOpen, onComplete, onRecords, onDay }: Omit<UntimedStripProps, 'live'>): Chip[] {
  const alone = facts.tasks.length === 1 && !facts.goals && !facts.food && !facts.workout
  const chips: Chip[] = facts.tasks.map((o) => ({
    key: o.id,
    pinned: false,
    node: (live) => <TaskChip occurrence={o} live={live} wrap={rows > 1} alone={alone} onOpen={() => onOpen(o)} onComplete={() => onComplete(o)} />,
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
            <Target size={14} className="shrink-0 text-accent" aria-hidden />
            <span className="truncate">{level >= TINY ? goals.tiny : level >= SHRINK ? goals.short : level >= 2 ? goals.brief : goals.text}</span>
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
          <span className={cn(PILL, 'bg-fill text-ink')}>
            <Utensils size={14} className="shrink-0 text-ink2" aria-hidden />
            <span className="truncate">{level >= TINY ? food.tiny : level >= 1 ? food.short : food.text}</span>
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
      node: (live, level) => (
        <button
          type="button"
          data-testid={live ? 'workout-chip' : undefined}
          data-state={workout.state}
          aria-label={`Тренировка: ${workout.text}`}
          onClick={() => onRecords(date, 'sport')}
          className={cn(HIT, 'w-full')}
        >
          <span className={cn(PILL, WORKOUT[workout.state])}>
            {workout.state === 'done' ? (
              <Check size={14} strokeWidth={3} className="shrink-0 text-success" aria-hidden />
            ) : (
              <Barbell size={14} className="shrink-0 text-ink2" aria-hidden />
            )}
            {level < TINY && <span className="truncate">{level >= SHRINK ? workout.short : workout.text}</span>}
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
  const { rows: allowed = 1 } = props
  const chips = chipsOf(props)
  const tasks = chips.filter((c) => !c.pinned)
  const pinned = chips.filter((c) => c.pinned)
  const ruler = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ count: number; level: Level }>({ count: tasks.length, level: 0 })
  const signature = `${allowed}|${chips.map((c) => c.key).join()}|${props.facts.tasks.map(titleOf).join()}|${[props.facts.goals?.text, props.facts.food?.text, props.facts.workout?.text].join()}`

  useLayoutEffect(() => {
    const node = ruler.current
    if (!node) return
    const width = (key: string) => node.querySelector<HTMLElement>(`[data-chip="${key}"]`)?.offsetWidth ?? 0
    const pinnedWidth = (key: string, level: Level) => (key === 'workout' && level === SHRINK ? Math.min(width(`${key}@${level}`), WORKOUT_BASIS_PX) : width(`${key}@${level}`))
    const taskWidth = (key: string, index: number) => (index === 0 ? Math.min(width(key), TASK_BASIS_PX) : width(key))
    const rows = (count: number, level: Level) =>
      rowsNeeded(
        [...tasks.slice(0, count).map((c, i) => taskWidth(c.key, i)), ...(count < tasks.length ? [width('more')] : []), ...pinned.map((c) => pinnedWidth(c.key, level))],
        node.clientWidth,
      )
    const measure = () => {
      let best: { count: number; level: Level } = { count: -1, level: SHRINK }
      for (const level of LEVELS) {
        if (level === TINY && best.count >= 0) break
        let count = tasks.length
        while (count > 0 && rows(count, level) > allowed) count -= 1
        if (rows(count, level) <= allowed && count > best.count) best = { count, level }
      }
      setFit({ count: Math.max(0, best.count), level: best.count < 0 ? TINY : best.level })
    }
    const observer = new ResizeObserver(measure)
    for (const element of [node, ...node.children]) observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [signature])

  const shown = Math.min(fit.count, tasks.length)
  const hidden = tasks.length - shown
  const more = (count: number, all: boolean, live: boolean) => (
    <button type="button" data-testid={live ? 'strip-more' : undefined} onClick={() => props.onDay(props.date)} className={HIT}>
      <span className={cn(PILL, 'whitespace-nowrap bg-fill font-semibold text-ink2')}>{all ? counted(count, 'дело', 'дела', 'дел') : `ещё ${count}`}</span>
    </button>
  )

  if (chips.length === 0) return null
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
          {more(99, shown === 0, false)}
        </div>
      </div>
      <div data-testid={props.live ? 'untimed-strip' : undefined} className="flex min-h-12 flex-wrap content-center items-center gap-x-1.5 py-0.5">
        {tasks.slice(0, shown).map((c, index) => (
          <div key={c.key} className={cn('min-w-0 max-w-full', index === 0 && 'max-w-max flex-[1_1_124px]')}>
            {c.node(props.live, 0)}
          </div>
        ))}
        {hidden > 0 && more(hidden, shown === 0, props.live)}
        {pinned.map((c) => (
          <div key={c.key} className={cn('min-w-0 max-w-full', c.key === 'workout' && fit.level === SHRINK && 'max-w-max flex-[1_1_92px]')}>
            {c.node(props.live, fit.level)}
          </div>
        ))}
      </div>
    </div>
  )
}
