import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { TopicDot } from '../../../../components/Meta'
import { useOnline } from '../../../../data/connection'
import type { FeatureSwitches } from '../../../../features'
import { addDays, dayMonth, fromISO, minutesToTime, weekdayFull, weekdayOf, startOfWeekISO } from '../../../../lib/dates'
import { isOpen, isTimed, startOf, titleOf } from '../../../../lib/occurrences'
import { useNowMinutes } from '../../../../lib/useToday'
import type { Occurrence } from '../../../../types'
import { Notice, cn, useShort } from '../../../../ui'
import { HourColumn } from '../grid/HourColumn'
import { HourGutter } from '../grid/HourGutter'
import { topOf, useTextMetrics, type GridScale } from '../grid/scale'
import { dayFacts } from './dayFacts'
import { Pages } from './Pages'
import { UntimedColumn } from './UntimedColumn'
import { UntimedStrip, type StripActions } from './UntimedStrip'
import { useBlockDrag } from './useBlockDrag'
import type { RangeData } from './useRangeData'
import { useSwipe } from './useSwipe'
import { WeekStrip } from './WeekStrip'

export type Span = 1 | 3

export interface Slot {
  date: string
  start: number
}

interface DaysPaneProps extends StripActions {
  span: Span
  selected: string
  today: string
  jump: number
  data: RangeData
  byDate: Map<string, Occurrence[]>
  features: FeatureSwitches
  draft: Slot | null
  onShift: (days: number) => void
  onSelect: (date: string) => void
  onDrill: (date: string) => void
  onSlot: (date: string, start: number) => void
  onMove: (occurrence: Occurrence, start: number) => void
}

const HOUR_PX = 64
const EARLY_MINUTES = 8 * 60
const LEAD_MINUTES = 60
const NEAR_LEAD_MINUTES = 15
const TITLE_MINUTES = 30
const TOP_PAD_PX = 10
const SIDE_ROWS = 6

const daysFrom = (date: string, span: Span): string[] => Array.from({ length: span }, (_, i) => addDays(date, i))

function leadFor(now: number, next: number, visible: number): number {
  const needed = next - now + TITLE_MINUTES
  if (needed + LEAD_MINUTES <= visible || needed + NEAR_LEAD_MINUTES > visible) return LEAD_MINUTES
  return visible - needed
}

const scrollFor = (scale: GridScale, minutes: number): number => Math.max(0, TOP_PAD_PX + topOf(scale, Math.max(0, minutes)) - scale.linePx / 2 - 2)

function wholeLabel(scale: GridScale, minutes: number): number {
  const past = minutes % 60
  return past > 0 && past * scale.hourPx < (scale.linePx + 4) * 60 ? minutes - past : minutes
}

const soonest = (items: Occurrence[], after: number): Occurrence | undefined =>
  items.filter((o) => isOpen(o) && startOf(o)! > after).sort((a, b) => startOf(a)! - startOf(b)!)[0]

function NextLine({ occurrence, day, left, onPress }: { occurrence: Occurrence; day?: string; left: number; onPress: () => void }) {
  const Arrow = day ? ChevronRight : ChevronDown
  return (
    <div className="pointer-events-none absolute bottom-2 right-0 z-20 flex justify-center px-2" style={{ left }}>
      <button
        type="button"
        data-testid="next-line"
        onClick={onPress}
        className="pointer-events-auto flex min-h-11 w-full max-w-[520px] items-center gap-2 rounded-xl border-2 border-accent bg-surface px-3 py-1 text-left text-secondary text-ink shadow-float active:bg-tint"
      >
        <TopicDot topicId={occurrence.task?.topic_id} />
        <span className="min-w-0 flex-1">
          <span className="font-semibold">
            Дальше: {day ? `${day} ` : ''}в {minutesToTime(startOf(occurrence)!)}
          </span>
          <span className="block truncate text-ink2">{titleOf(occurrence)}</span>
        </span>
        <Arrow size={20} className="shrink-0 text-accent" aria-hidden />
      </button>
    </div>
  )
}

const around = (date: string, step: number): [string, string, string] => [addDays(date, -step), date, addDays(date, step)]

function DateHead({ date, today, live, onDrill }: { date: string; today: string; live: boolean; onDrill: (date: string) => void }) {
  const isToday = date === today
  return (
    <button
      type="button"
      data-testid={live ? `head-${date}` : undefined}
      tabIndex={live ? undefined : -1}
      aria-label={`${weekdayFull(date)}, ${dayMonth(date)}: открыть день`}
      aria-current={isToday ? 'date' : undefined}
      onClick={() => onDrill(date)}
      className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 border-l border-hairline active:bg-fill"
    >
      <span className={cn('text-secondary', isToday ? 'font-semibold text-accent' : 'text-muted')}>{weekdayOf(date)}</span>
      <span className={cn('flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-body font-semibold tabular-nums', isToday ? 'bg-accent text-white' : 'text-ink')}>
        {fromISO(date).getDate()}
      </span>
    </button>
  )
}

export function DaysPane(props: DaysPaneProps) {
  const { span, selected, today, jump, data, byDate, features, draft, onShift, onSelect, onDrill, onSlot, onMove, onOpen } = props
  const now = useNowMinutes()
  const online = useOnline()
  const metrics = useTextMetrics()
  const scale = useMemo<GridScale>(
    () => ({ ...metrics, hourPx: Math.max(HOUR_PX, Math.round(metrics.linePx * 4)), first: 0, last: 24, shortestMinutes: 15 }),
    [metrics],
  )
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useBlockDrag(scroller, scale, onMove)
  const surface = useSwipe((direction) => onShift(direction * span), drag.active)
  const weeks = useSwipe((direction) => onShift(direction * 7))

  const timedByDate = useMemo(() => new Map([...byDate].map(([date, items]) => [date, items.filter(isTimed)])), [byDate])
  const none = useMemo<Occurrence[]>(() => [], [])
  const openRef = useRef(onOpen)
  openRef.current = onOpen
  const openBlock = useCallback(
    (occurrence: Occurrence) => {
      if (drag.clickAllowed()) openRef.current(occurrence)
    },
    [drag.clickAllowed],
  )

  const dates = daysFrom(selected, span)
  const ready = dates.every(data.loaded)
  const scrollKey = `${jump}:${span}:${scale.hourPx}`
  const scrolled = useRef({ key: '', ready: false })
  const short = useShort()
  const todayNext = dates.includes(today) ? soonest(timedByDate.get(today) ?? none, now) : undefined
  const tomorrow = addDays(today, 1)
  const later = !todayNext && span === 1 && selected === today && ready ? soonest(timedByDate.get(tomorrow) ?? none, -1) : undefined
  const [below, setBelow] = useState(false)
  const check = () => {
    const node = scroller.current
    const start = todayNext ? startOf(todayNext)! : null
    setBelow(!!node && start !== null && TOP_PAD_PX + topOf(scale, start) + scale.linePx > node.scrollTop + node.clientHeight)
  }
  const latestCheck = useRef(check)
  latestCheck.current = check
  useLayoutEffect(check)
  useEffect(() => {
    const node = scroller.current
    if (!node) return
    const observer = new ResizeObserver(() => latestCheck.current())
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const node = scroller.current
    const done = scrolled.current
    const again = done.key === scrollKey
    if (!node || (again && (done.ready || !ready))) return
    scrolled.current = { key: scrollKey, ready }
    if (again && dates.includes(today)) return
    const starts = dates.flatMap((date) => (timedByDate.get(date) ?? []).map((o) => startOf(o)!))
    const focus = dates.includes(today) ? now : starts.length > 0 ? Math.min(...starts) : EARLY_MINUTES
    const lead = todayNext ? leadFor(now, startOf(todayNext)!, (node.clientHeight / scale.hourPx) * 60) : LEAD_MINUTES
    node.scrollTop = scrollFor(scale, wholeLabel(scale, focus - lead))
    latestCheck.current()
  }, [scrollKey, ready])

  const factsOf = (date: string) => dayFacts(byDate.get(date) ?? [], data.summaries.get(date), data.summarised(date), features)
  const marker = drag.lifted ? drag.lifted.start : dates.includes(today) ? now : null
  const quiet = ready && !draft && !drag.lifted && dates.every((date) => (timedByDate.get(date) ?? []).length === 0)
  const weekStart = startOfWeekISO(selected)

  const aside = short && span === 1
  const untimed = (
    <div className="shrink-0 border-b border-hairline bg-surface">
      {span === 1 ? (
        <Pages anchors={around(selected, span)}>
          {({ anchor, live }) => (
            <UntimedStrip
              date={anchor}
              facts={factsOf(anchor)}
              live={live}
              rows={aside ? SIDE_ROWS : 1}
              onOpen={onOpen}
              onComplete={props.onComplete}
              onRecords={props.onRecords}
              onDay={props.onDay}
            />
          )}
        </Pages>
      ) : (
        <div className="flex">
          <span className="shrink-0" style={{ width: scale.gutterPx }} />
          <Pages anchors={around(selected, span)} className="min-w-0 flex-1">
            {({ anchor, live }) => (
              <div className="flex h-full">
                {daysFrom(anchor, span).map((date) => (
                  <UntimedColumn key={date} date={date} facts={factsOf(date)} live={live} onDay={props.onDay} />
                ))}
              </div>
            )}
          </Pages>
        </div>
      )}
    </div>
  )

  return (
    <div className={cn('flex min-h-0 grow', aside ? 'flex-row' : 'flex-col')}>
      <div className={cn('shrink-0', aside && 'flex w-64 flex-col overflow-y-auto border-r border-hairline bg-surface', span !== 1 && 'hidden')}>
        <div ref={weeks} className="shrink-0 touch-pan-y select-none border-b border-hairline bg-surface">
          {span === 1 && (
            <Pages anchors={around(weekStart, 7)}>
              {({ anchor, live }) => (
                <WeekStrip
                  anchor={anchor}
                  selected={selected}
                  today={today}
                  byDate={byDate}
                  summaries={data.summaries}
                  live={live}
                  onSelect={(date) => (date === selected ? props.onDay(date) : onSelect(date))}
                />
              )}
            </Pages>
          )}
        </div>
        {aside && untimed}
      </div>
      <div ref={surface} className="flex min-h-0 min-w-0 grow touch-pan-y select-none flex-col">
        {span === 3 && (
          <div className="flex bg-surface">
            <span className="shrink-0" style={{ width: scale.gutterPx }} />
            <Pages anchors={around(selected, span)} className="min-w-0 flex-1">
              {({ anchor, live }) => (
                <div className="flex">
                  {daysFrom(anchor, span).map((date) => (
                    <DateHead key={date} date={date} today={today} live={live} onDrill={onDrill} />
                  ))}
                </div>
              )}
            </Pages>
          </div>
        )}
        {!aside && untimed}
        {data.resource.error && (!ready || online) && (
          <div className="px-3 py-2">
            <Notice testid={ready ? 'stale-notice' : 'load-error'} actionLabel="Повторить" onAction={() => void data.resource.refetch()}>
              {ready ? 'Данные могли устареть' : 'Не удалось загрузить'}: {data.resource.error}
            </Notice>
          </div>
        )}
        <div className="relative min-h-0 grow bg-surface">
          <div
            ref={scroller}
            data-testid="time-scroll"
            className="absolute inset-0 touch-pan-y overflow-y-auto overscroll-contain"
            style={{ WebkitTouchCallout: 'none' }}
            onScroll={check}
          >
            <div data-testid="time-grid" className={cn('flex', below || later ? 'pb-16' : 'pb-3')} style={{ paddingTop: TOP_PAD_PX }}>
              <HourGutter scale={scale} marker={marker} moving={drag.lifted !== null} />
              <Pages anchors={around(selected, span)} className="min-w-0 flex-1">
                {({ anchor, live }) => (
                  <div className="flex">
                    {daysFrom(anchor, span).map((date) => (
                      <HourColumn
                        key={date}
                        date={date}
                        today={today}
                        now={now}
                        items={timedByDate.get(date) ?? none}
                        scale={scale}
                        compact={span > 1}
                        live={live}
                        loading={!data.loaded(date) && !data.resource.error}
                        draft={draft?.date === date ? draft.start : null}
                        lifted={live ? drag.lifted : null}
                        onOpen={openBlock}
                        onSlot={onSlot}
                        onPress={drag.press}
                      />
                    ))}
                  </div>
                )}
              </Pages>
            </div>
          </div>
          {below && todayNext && (
            <NextLine occurrence={todayNext} left={scale.gutterPx} onPress={() => scroller.current && (scroller.current.scrollTop = scrollFor(scale, startOf(todayNext)! - LEAD_MINUTES))} />
          )}
          {later && !below && <NextLine occurrence={later} day="завтра" left={scale.gutterPx} onPress={() => onSelect(tomorrow)} />}
          {quiet && !below && !later && (
            <p className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
              <span data-testid="grid-hint" className="rounded-full bg-ink/85 px-3 py-1.5 text-center text-secondary text-white">
                Нажми на время, чтобы добавить
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
