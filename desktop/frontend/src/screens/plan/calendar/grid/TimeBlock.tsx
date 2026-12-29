import { memo, type CSSProperties, type PointerEvent } from 'react'
import { Check } from 'lucide-react'
import { useTopicTone, type Tone } from '../../../../data/topicTones'
import { minutesToTime } from '../../../../lib/dates'
import { durationOf, isRoutine, startOf, titleOf } from '../../../../lib/occurrences'
import { cssEdge, type Placed } from '../../../../lib/overlap'
import type { Occurrence } from '../../../../types'
import { cn } from '../../../../ui'
import { SLOT_MINUTES, clampLines, rangeText, topOf, type GridScale } from './scale'

export type PressBlock = (event: PointerEvent<HTMLElement>, occurrence: Occurrence) => void

interface TimeBlockProps {
  occurrence: Occurrence
  placed: Placed
  scale: GridScale
  compact: boolean
  past: boolean
  current: boolean
  lifted: boolean
  live: boolean
  onOpen: (occurrence: Occurrence) => void
  onPress?: PressBlock
}

type State = 'open' | 'now' | 'past' | 'done' | 'skipped'

const MIN_BLOCK_PX = 22
const GAP_PX = 2
const TOUCH_PX = 44
const TITLE_LINE_RATIO = 1.25

const FLAT: Record<State, string> = {
  open: 'border-bright bg-tint text-ink',
  now: 'border-accent bg-tint-press text-ink ring-1 ring-inset ring-accent',
  past: 'border-slate-300 bg-fill text-ink2',
  done: 'border-success bg-[#E7F6F1] text-ink',
  skipped: 'border-dashed border-slate-300 bg-surface text-muted',
}

const RAISED: Record<State, string> = {
  open: 'border-bright bg-surface text-ink ring-1 ring-bright',
  now: 'border-accent bg-surface text-ink ring-2 ring-accent',
  past: 'border-slate-300 bg-surface text-ink2 ring-1 ring-slate-300',
  done: 'border-success bg-surface text-ink ring-1 ring-success',
  skipped: 'border-dashed border-slate-300 bg-surface text-muted ring-1 ring-slate-200',
}

const SOLID = 'border-accent bg-accent text-white'

const STATE_WORD: Record<State, string> = {
  open: '',
  now: ', идёт сейчас',
  past: ', прошло',
  done: ', выполнено',
  skipped: ', пропущено',
}

function paintOf(topic: Tone, state: State, solid: boolean, raised: boolean): CSSProperties {
  if (solid) return { backgroundColor: topic.solid, borderColor: topic.solid }
  const fill = (state === 'open' || state === 'now') && !raised ? topic.tint : undefined
  return {
    borderColor: state === 'skipped' ? undefined : topic.solid,
    backgroundColor: fill,
    '--tw-ring-color': state === 'open' || state === 'now' ? topic.solid : undefined,
  } as CSSProperties
}

function stateOf(occurrence: Occurrence, past: boolean, current: boolean): State {
  if (occurrence.status === 'completed') return 'done'
  if (occurrence.status === 'skipped') return 'skipped'
  if (occurrence.status === 'missed' || past) return 'past'
  return current ? 'now' : 'open'
}

interface Strip {
  top: number
  height: number
}

function stripsBetween(placed: Placed, scale: GridScale, top: number, height: number, least: number): Strip[] {
  return placed.covers
    .map((cover, i) => {
      const from = topOf(scale, cover.end) - top
      const next = placed.covers[i + 1]
      return { top: from, height: Math.min(height, next ? topOf(scale, next.start) - top : height) - from }
    })
    .filter((strip) => strip.height >= least)
}

export function blockHeight(scale: GridScale, start: number, length: number, nextStart: number | null): number {
  const real = (length / 60) * scale.hourPx
  const room = nextStart === null ? MIN_BLOCK_PX : ((nextStart - start) / 60) * scale.hourPx
  return Math.max(real, Math.min(MIN_BLOCK_PX, room)) - GAP_PX
}

function Block({ occurrence, placed, scale, compact, past, current, lifted, live, onOpen, onPress }: TimeBlockProps) {
  const start = startOf(occurrence)!
  const length = durationOf(occurrence)
  const top = topOf(scale, start)
  const height = blockHeight(scale, start, Math.max(scale.shortestMinutes, length || SLOT_MINUTES), placed.nextStart)
  const visible = placed.covers.length === 0 ? height : Math.min(height, topOf(scale, placed.covers[0].start) - top)
  const state = stateOf(occurrence, past, current)
  const toneFor = useTopicTone()
  const topicId = occurrence.task?.topic_id
  const titleLine = compact ? scale.linePx : scale.linePx * TITLE_LINE_RATIO
  const tiny = height < titleLine + GAP_PX
  const room = visible - (tiny ? 0 : 4)
  const stacked = room >= titleLine + scale.linePx
  const lines = stacked ? Math.max(1, Math.floor((room - scale.linePx) / titleLine)) : 1
  const range = rangeText(start, length)
  const title = titleOf(occurrence)
  const sides = compact ? 'inset-x-1' : 'inset-x-1.5'
  const note = occurrence.day_change?.note
  const mark = occurrence.day_change?.word ?? occurrence.moved_note
  const solid = !isRoutine(occurrence) && (state === 'open' || state === 'now')
  const paint = topicId ? paintOf(toneFor(topicId), state, solid, placed.depth > 0) : undefined
  const faint = solid ? 'text-white/90' : 'text-ink2'
  const textStyle = placed.textShare < 1 ? { maxWidth: `${placed.textShare * 100}%` } : undefined

  const heading = (
    <span className={cn('shrink-0 overflow-hidden break-words font-semibold', tiny && 'leading-none', state === 'skipped' && 'line-through')} style={{ ...clampLines(lines), ...textStyle }}>
      {state === 'done' && <Check size={12} strokeWidth={3} className="mr-0.5 inline-block align-[-1px] text-success" aria-hidden />}
      {title}
      {!stacked && !compact && <span className={cn('ml-1.5 text-caption font-normal tabular-nums', faint)}>{range}</span>}
    </span>
  )

  return (
    <button
      type="button"
      data-testid={live ? 'time-block' : undefined}
      data-short={height < TOUCH_PX || undefined}
      data-state={state}
      tabIndex={live ? undefined : -1}
      aria-label={`${title}, ${range}${occurrence.moved_note ? `, ${occurrence.moved_note}` : STATE_WORD[state]}${note ? `, ${note}` : ''}`}
      onClick={() => onOpen(occurrence)}
      onPointerDown={onPress ? (event) => onPress(event, occurrence) : undefined}
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        'absolute overflow-clip rounded-lg border-l-[3px] text-left',
        compact ? 'text-caption' : 'text-secondary',
        tiny && 'text-[calc(11px*var(--fs,1))] leading-none',
        solid ? cn(SOLID, placed.depth > 0 && 'ring-1 ring-surface', state === 'now' && 'ring-2 ring-inset ring-white/70') : placed.depth > 0 ? RAISED[state] : FLAT[state],
        lifted && 'opacity-30',
      )}
      style={{ ...paint, top, height, left: cssEdge(placed.left, 1), width: cssEdge(placed.width, -GAP_PX), zIndex: placed.depth }}
    >
      <span className={cn('absolute top-0 flex flex-col', sides, stacked ? 'py-0.5' : 'justify-center')} style={{ height: visible }}>
        {stacked ? (
          <span className="sticky top-0.5 flex min-w-0 flex-col">
            {heading}
            <span className={cn('flex shrink-0 flex-wrap overflow-hidden whitespace-nowrap text-caption tabular-nums', faint)} style={{ ...textStyle, height: scale.linePx }}>
              <span>{minutesToTime(start)}</span>
              <span>{range.slice(minutesToTime(start).length)}</span>
              {mark && <span className="ml-1.5">{mark}</span>}
            </span>
          </span>
        ) : (
          heading
        )}
      </span>
      {stripsBetween(placed, scale, top, height, titleLine + 4).map((strip) => (
        <span key={strip.top} data-testid={live ? 'block-again' : undefined} aria-hidden className={cn('absolute py-0.5', sides)} style={strip}>
          <span className={cn('sticky top-0.5 block truncate', faint)}>{title}</span>
        </span>
      ))}
    </button>
  )
}

export const TimeBlock = memo(Block)
