import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { useOnline } from '../../../../data/connection'
import type { FeatureSwitches } from '../../../../features'
import { addDays, dayMonth, fromISO, weekdayFull, weekdayOf, startOfWeekISO } from '../../../../lib/dates'
import { isTimed, startOf } from '../../../../lib/occurrences'
import { useNowMinutes } from '../../../../lib/useToday'
import type { Occurrence } from '../../../../types'
import { Notice, cn } from '../../../../ui'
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

const daysFrom = (date: string, span: Span): string[] => Array.from({ length: span }, (_, i) => addDays(date, i))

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

  useLayoutEffect(() => {
    const node = scroller.current
    const done = scrolled.current
    const again = done.key === scrollKey
    if (!node || (again && (done.ready || !ready))) return
    scrolled.current = { key: scrollKey, ready }
    if (again && dates.includes(today)) return
    const starts = dates.flatMap((date) => (timedByDate.get(date) ?? []).map((o) => startOf(o)!))
    const focus = dates.includes(today) ? now : starts.length > 0 ? Math.min(...starts) : EARLY_MINUTES
    node.scrollTop = Math.max(0, topOf(scale, Math.max(0, focus - LEAD_MINUTES)) - scale.linePx / 2 - 2)
  }, [scrollKey, ready])

  const factsOf = (date: string) => dayFacts(date, today, byDate.get(date) ?? [], data.summaries.get(date), data.summarised(date), features)
  const marker = drag.lifted ? drag.lifted.start : dates.includes(today) ? now : null
  const quiet = ready && !draft && !drag.lifted && dates.every((date) => (timedByDate.get(date) ?? []).length === 0)
  const weekStart = startOfWeekISO(selected)

  return (
    <div className="flex min-h-0 grow flex-col">
      {span === 1 && (
        <div ref={weeks} className="touch-pan-y select-none border-b border-hairline bg-surface">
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
        </div>
      )}
      <div ref={surface} className="flex min-h-0 grow touch-pan-y select-none flex-col">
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
        <div className="border-b border-hairline bg-surface">
          {span === 1 ? (
            <Pages anchors={around(selected, span)}>
              {({ anchor, live }) => (
                <UntimedStrip
                  date={anchor}
                  facts={factsOf(anchor)}
                  live={live}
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
          >
            <div data-testid="time-grid" className="flex pb-3">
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
          {quiet && (
            <p className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-4">
              <span data-testid="grid-hint" className="rounded-full bg-ink/85 px-3 py-1.5 text-center text-secondary text-white">
                Нажмите на время, чтобы добавить
              </span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
