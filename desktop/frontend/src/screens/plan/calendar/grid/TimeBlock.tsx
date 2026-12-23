import { memo, type PointerEvent } from 'react'
import { Check } from 'lucide-react'
import { minutesToTime } from '../../../../lib/dates'
import { durationOf, startOf, titleOf } from '../../../../lib/occurrences'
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

type Tone = 'open' | 'now' | 'past' | 'done' | 'skipped'

const MIN_BLOCK_PX = 22
const GAP_PX = 2
const TOUCH_PX = 44
const TITLE_LINE_RATIO = 1.25

const FLAT: Record<Tone, string> = {
  open: 'border-bright bg-tint text-ink',
  now: 'border-accent bg-tint-press text-ink ring-1 ring-inset ring-accent',
  past: 'border-slate-300 bg-fill text-ink2',
  done: 'border-success bg-[#E7F6F1] text-ink',
  skipped: 'border-dashed border-slate-300 bg-surface text-muted',
}

const RAISED: Record<Tone, string> = {
  open: 'border-bright bg-surface text-ink ring-1 ring-bright',
  now: 'border-accent bg-surface text-ink ring-2 ring-accent',
  past: 'border-slate-300 bg-surface text-ink2 ring-1 ring-slate-300',
  done: 'border-success bg-surface text-ink ring-1 ring-success',
  skipped: 'border-dashed border-slate-300 bg-surface text-muted ring-1 ring-slate-200',
}

const STATE_WORD: Record<Tone, string> = {
  open: '',
  now: ', идёт сейчас',
  past: ', прошло',
  done: ', выполнено',
  skipped: ', пропущено',
}

function toneOf(occurrence: Occurrence, past: boolean, current: boolean): Tone {
  if (occurrence.status === 'completed') return 'done'
  if (occurrence.status === 'skipped') return 'skipped'
  if (occurrence.status === 'missed' || past) return 'past'
  return current ? 'now' : 'open'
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
  const visible = placed.coveredFrom === null ? height : Math.min(height, topOf(scale, placed.coveredFrom) - top)
  const tone = toneOf(occurrence, past, current)
  const titleLine = compact ? scale.linePx : scale.linePx * TITLE_LINE_RATIO
  const tiny = height < titleLine + GAP_PX
  const room = visible - (tiny ? 0 : 4)
  const stacked = room >= titleLine + scale.linePx
  const lines = stacked ? Math.max(1, Math.floor((room - scale.linePx) / titleLine)) : 1
  const range = rangeText(start, length)
  const title = titleOf(occurrence)
  const textStyle = placed.textShare < 1 ? { maxWidth: `${placed.textShare * 100}%` } : undefined

  const heading = (
    <span className={cn('shrink-0 overflow-hidden break-words font-semibold', tiny && 'leading-none', tone === 'skipped' && 'line-through')} style={{ ...clampLines(lines), ...textStyle }}>
      {tone === 'done' && <Check size={12} strokeWidth={3} className="mr-0.5 inline-block align-[-1px] text-success" aria-hidden />}
      {title}
      {!stacked && !compact && <span className="ml-1.5 text-caption font-normal tabular-nums text-ink2">{range}</span>}
    </span>
  )

  return (
    <button
      type="button"
      data-testid={live ? 'time-block' : undefined}
      data-short={height < TOUCH_PX || undefined}
      data-state={tone}
      tabIndex={live ? undefined : -1}
      aria-label={`${title}, ${range}${STATE_WORD[tone]}`}
      onClick={() => onOpen(occurrence)}
      onPointerDown={onPress ? (event) => onPress(event, occurrence) : undefined}
      onContextMenu={(event) => event.preventDefault()}
      className={cn(
        'absolute flex flex-col items-stretch overflow-clip rounded-lg border-l-[3px] px-1 text-left',
        compact ? 'text-caption' : 'px-1.5 text-secondary',
        tiny ? 'justify-center text-[calc(11px*var(--fs,1))] leading-none' : stacked ? 'py-0.5' : 'justify-center',
        placed.depth > 0 ? RAISED[tone] : FLAT[tone],
        lifted && 'opacity-30',
      )}
      style={{ top, height, left: cssEdge(placed.left, 1), width: cssEdge(placed.width, -GAP_PX), zIndex: placed.depth }}
    >
      {stacked ? (
        <span className="sticky top-0.5 flex min-w-0 flex-col">
          {heading}
          <span className="flex shrink-0 flex-wrap overflow-hidden whitespace-nowrap text-caption tabular-nums text-ink2" style={{ ...textStyle, height: scale.linePx }}>
            <span>{minutesToTime(start)}</span>
            <span>{range.slice(minutesToTime(start).length)}</span>
          </span>
        </span>
      ) : (
        heading
      )}
    </button>
  )
}

export const TimeBlock = memo(Block)
