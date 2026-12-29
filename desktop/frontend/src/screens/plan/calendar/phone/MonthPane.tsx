import { useTopicTone, type ToneOf } from '../../../../data/topicTones'
import type { FeatureSwitches } from '../../../../features'
import { WEEKDAYS_SHORT, addMonths, fromISO, monthGrid, sameMonth, startOfMonth } from '../../../../lib/dates'
import { byDayOrder, isOpen, isOverdue, isTimed, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { Barbell, cn, useShort } from '../../../../ui'
import type { OccurrenceActions } from '../../../today/occurrenceActions'
import { dayLabel, dayMark, notable } from '../marks'
import { DayAgenda } from './DayAgenda'
import { workoutFacts } from './dayFacts'
import { Pages } from './Pages'
import type { RangeData } from './useRangeData'
import { useSwipe, type Direction } from './useSwipe'

interface MonthPaneProps {
  selected: string
  today: string
  data: RangeData
  byDate: Map<string, Occurrence[]>
  features: FeatureSwitches
  actions: OccurrenceActions
  onShift: (direction: Direction) => void
  onSelect: (date: string) => void
  onDrill: (date: string) => void
  onOpen: (occurrence: Occurrence) => void
  onRecords: (date: string, part: 'sport' | 'nutrition') => void
}

interface Dot {
  key: string
  color: string
  hollow: boolean
  faded: boolean
}

const ROW_PX = 48
const SLOTS = 4
const OVERDUE_COLOR = '#EF4444'

const WORKOUT_STATE = { done: 'выполнена', skipped: 'пропущена', planned: 'по плану' }

const inCellOrder = (a: Occurrence, b: Occurrence): number =>
  Number(!isOpen(a)) - Number(!isOpen(b)) || Number(!isTimed(a)) - Number(!isTimed(b)) || byDayOrder(a, b)

function dotOf(o: Occurrence, today: string, toneOf: ToneOf): Dot {
  return {
    key: o.id,
    color: isOverdue(o, today) ? OVERDUE_COLOR : toneOf(o.task?.topic_id).solid,
    hollow: o.status === 'skipped',
    faded: !isOpen(o) && o.status !== 'skipped',
  }
}

function weeksOf(month: string): string[][] {
  const cells = monthGrid(month)
  return Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7)).filter((week) => week.some((date) => sameMonth(date, month)))
}

function Dots({ dots, workout, dim }: { dots: Dot[]; workout: boolean; dim: boolean }) {
  const room = workout ? SLOTS - 1 : SLOTS
  const shown = dots.length > room ? dots.slice(0, room - 1) : dots
  const rest = dots.length - shown.length
  return (
    <span aria-hidden data-testid="day-dots" className={cn('flex h-4 items-center justify-center gap-0.5', dim && 'opacity-40')}>
      {shown.map((dot) => (
        <span
          key={dot.key}
          data-dot
          className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dot.faded && 'opacity-60', dot.hollow && 'border border-muted')}
          style={dot.hollow ? undefined : { backgroundColor: dot.color }}
        />
      ))}
      {workout && <Barbell size={11} className="shrink-0 text-ink2" />}
      {rest > 0 && <span className="text-[calc(10px*var(--fs,1))] font-semibold leading-none text-ink2">+{rest}</span>}
    </span>
  )
}

interface MonthPageProps {
  month: string
  live: boolean
  selected: string
  today: string
  data: RangeData
  byDate: Map<string, Occurrence[]>
  sport: boolean
  onPress: (date: string) => void
}

function MonthPage({ month, live, selected, today, data, byDate, sport, onPress }: MonthPageProps) {
  const weeks = weeksOf(month)
  const toneOf = useTopicTone()
  return (
    <div className="grid h-full grid-cols-7 px-1" style={{ gridTemplateRows: `repeat(${weeks.length}, minmax(0, 1fr))` }}>
      {weeks.flat().map((date) => {
        const items = byDate.get(date) ?? []
        const summary = data.summaries.get(date)
        const inMonth = sameMonth(date, month)
        const marked = notable(items).sort(inCellOrder)
        const workout = sport ? workoutFacts(summary) : null
        const names = [...(workout ? [`${workout.short}, тренировка ${WORKOUT_STATE[workout.state]}`] : []), ...marked.map(titleOf)]
        const chosen = date === selected
        return (
          <button
            key={date}
            type="button"
            data-testid={live ? `cell-${date}` : undefined}
            data-state={dayMark(items, summary)}
            tabIndex={live ? undefined : -1}
            aria-label={[dayLabel(date, items), ...names].join(', ')}
            aria-pressed={chosen}
            aria-current={date === today ? 'date' : undefined}
            onClick={() => onPress(date)}
            className={cn('flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl active:bg-fill', chosen && 'bg-tint')}
          >
            <span
              className={cn(
                'flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1 text-secondary tabular-nums',
                date === today ? 'bg-accent font-semibold text-white' : chosen ? 'font-semibold text-accent ring-2 ring-inset ring-accent' : inMonth ? 'text-ink' : 'text-muted',
              )}
            >
              {fromISO(date).getDate()}
            </span>
            <Dots dots={marked.map((o) => dotOf(o, today, toneOf))} workout={!!workout} dim={!inMonth} />
          </button>
        )
      })}
    </div>
  )
}

export function MonthPane({ onShift, onSelect, onDrill, onOpen, onRecords, actions, features, selected, today, data, byDate }: MonthPaneProps) {
  const surface = useSwipe(onShift)
  const short = useShort()
  const month = startOfMonth(selected)
  const sport = features.on('sport.calendar')
  const press = (date: string) => (date === selected ? onDrill(date) : onSelect(date))
  return (
    <div className={cn('flex min-h-0 grow', short ? 'flex-row' : 'flex-col')}>
      <div
        ref={surface}
        data-testid="month-grid"
        role="group"
        aria-label="Месяц"
        className={cn('flex shrink-0 touch-pan-y select-none flex-col bg-surface', short && 'min-h-0 w-[308px] border-r border-hairline')}
      >
        <div className="grid shrink-0 grid-cols-7 px-1">
          {WEEKDAYS_SHORT.map((label, index) => (
            <span key={label} className={cn('py-1 text-center text-caption', index > 4 ? 'text-ink2' : 'text-muted')}>
              {label}
            </span>
          ))}
        </div>
        <div className={cn(short && 'min-h-0 grow')} style={short ? undefined : { height: weeksOf(month).length * ROW_PX }}>
          <Pages anchors={[addMonths(month, -1), month, addMonths(month, 1)]} className="h-full">
            {({ anchor, live }) => (
              <MonthPage month={anchor} live={live} selected={selected} today={today} data={data} byDate={byDate} sport={sport} onPress={press} />
            )}
          </Pages>
        </div>
      </div>
      <DayAgenda
        date={selected}
        today={today}
        items={byDate.get(selected) ?? []}
        summary={data.summaries.get(selected)}
        features={features}
        actions={actions}
        onOpen={onOpen}
        onRecords={onRecords}
        onDrill={onDrill}
      />
    </div>
  )
}
