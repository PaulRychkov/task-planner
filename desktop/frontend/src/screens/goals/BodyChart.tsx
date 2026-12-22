import { useState, type PointerEvent } from 'react'
import { dayMonth, toISO } from '../../lib/dates'
import { num } from '../../wellness'
import type { BodyPoint } from '../../wellness'

const TOP = 10
const BOTTOM = 90
const LEFT = 3
const RIGHT = 97
const MIN_SPAN = 1
const DOT_LIMIT = 40

interface BodyChartProps {
  points: BodyPoint[]
  unit: string
  label: string
}

export const dateOf = (at: string): string => dayMonth(toISO(new Date(at)))

export function BodyChart({ points, unit, label }: BodyChartProps) {
  const [picked, setPicked] = useState<number | null>(null)
  const times = points.map((p) => Date.parse(p.at))
  const values = points.map((p) => p.value)
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(high - low, MIN_SPAN)
  const base = low - (span - (high - low)) / 2
  const x = (i: number) => LEFT + ((times[i] - t0) / Math.max(1, t1 - t0)) * (RIGHT - LEFT)
  const y = (value: number) => BOTTOM - ((value - base) / span) * (BOTTOM - TOP)
  const at = picked ?? points.length - 1
  const ticks = high === low ? [high] : [high, (high + low) / 2, low]
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')
  const area = `${line} ${x(points.length - 1)},${BOTTOM} ${x(0)},${BOTTOM}`

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const share = ((event.clientX - box.left) / box.width) * 100
    setPicked(points.reduce((best, _, i) => (Math.abs(x(i) - share) < Math.abs(x(best) - share) ? i : best), 0))
  }

  return (
    <div data-testid="body-chart">
      <p className="mb-2 text-body text-ink">
        {dateOf(points[at].at)}: <b className="tabular-nums">{num(points[at].value, 1)}</b> {unit}
      </p>
      <div className="flex gap-2">
        <div className="relative h-40 w-11 shrink-0 text-caption tabular-nums text-muted" aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>
              {num(tick, 1)}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={`График: ${label}, с ${dateOf(points[0].at)} по ${dateOf(points[points.length - 1].at)}`}
          className="relative h-40 min-w-0 flex-1 touch-pan-y select-none"
          onPointerDown={pick}
          onPointerMove={(event) => {
            if (event.pointerType === 'mouse' || event.buttons > 0) pick(event)
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setPicked(null)
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            {ticks.map((tick) => (
              <line key={tick} x1={0} x2={100} y1={y(tick)} y2={y(tick)} className="stroke-hairline" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <polygon points={area} className="fill-tint" />
            <line x1={x(at)} x2={x(at)} y1={0} y2={100} className="stroke-light" strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            <polyline
              points={line}
              className="fill-none stroke-bright"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.length <= DOT_LIMIT &&
            points.map((p, i) => (
              <span
                key={p.at}
                className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bright"
                style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
                aria-hidden
              />
            ))}
          <span
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bright ring-2 ring-white"
            style={{ left: `${x(at)}%`, top: `${y(points[at].value)}%` }}
            aria-hidden
          />
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-[3.25rem] text-caption text-muted">
        <span>{dateOf(points[0].at)}</span>
        <span>{dateOf(points[points.length - 1].at)}</span>
      </div>
    </div>
  )
}
