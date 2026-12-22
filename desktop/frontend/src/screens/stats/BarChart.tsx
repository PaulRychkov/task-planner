import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { WEEKDAYS_SHORT, fromISO } from '../../lib/dates'
import type { DayStat } from './statsData'

interface BarChartProps {
  days: DayStat[]
  selected: string | null
  onSelect: (date: string | null) => void
}

export const SERIES = [
  { key: 'completed', label: 'Выполнено', color: '#00ADD8', edge: 'none' },
  { key: 'skipped', label: 'Пропущено', color: '#94A3B8', edge: 'none' },
  { key: 'missed', label: 'Не сделано', color: '#E2E8F0', edge: '#CBD5E1' },
] as const

const HEIGHT = 200
const LEFT = 32
const BOTTOM = 28
const TOP = 12
const MIN_LABEL_GAP = 28
const MAX_BAR = 32
const CAP = 2

const total = (d: DayStat) => d.completed + d.skipped + d.missed

function useWidth(): [RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    setWidth(node.clientWidth)
    const observer = new ResizeObserver(() => setWidth(node.clientWidth))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

function axisLabel(date: string, count: number): string {
  const d = fromISO(date)
  return count <= 7 ? WEEKDAYS_SHORT[(d.getDay() + 6) % 7] : String(d.getDate())
}

export function dayReadout(day: DayStat): string {
  return SERIES.map((s) => `${s.label.toLowerCase()} ${day[s.key]}`).join(', ')
}

export function BarChart({ days, selected, onSelect }: BarChartProps) {
  const [ref, width] = useWidth()
  const dragged = useRef(false)
  const peak = Math.max(4, ...days.map(total))
  const top = peak % 2 === 0 ? peak : peak + 1
  const plotH = HEIGHT - TOP - BOTTOM
  const slot = Math.max(1, (width - LEFT) / days.length)
  const bar = Math.min(MAX_BAR, slot * 0.6)
  const labelEvery = Math.max(1, Math.ceil(MIN_LABEL_GAP / slot))
  const y = (value: number) => TOP + plotH - (value / top) * plotH
  const key = (event: KeyboardEvent, date: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(selected === date ? null : date)
    }
  }
  const drag = (event: PointerEvent<SVGSVGElement>) => {
    if (event.buttons === 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.floor((event.clientX - box.left - LEFT) / slot)
    const date = days[index]?.date
    if (date === undefined || date === selected) return
    dragged.current = true
    onSelect(date)
  }
  const press = (date: string) => {
    if (dragged.current) {
      dragged.current = false
      return
    }
    onSelect(selected === date ? null : date)
  }

  return (
    <div ref={ref} className="w-full" data-testid="bar-chart">
      <svg
        width={width}
        height={HEIGHT}
        role="group"
        aria-label="Задачи по дням"
        className="touch-pan-y select-none"
        onPointerDown={() => {
          dragged.current = false
        }}
        onPointerMove={drag}
      >
        {[0, top / 2, top].map((tick) => (
          <g key={tick}>
            <line x1={LEFT} x2={width} y1={y(tick)} y2={y(tick)} stroke="#E2E8F0" />
            <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" fontSize="12" fill="#64748B">
              {tick}
            </text>
          </g>
        ))}
        {days.map((day, index) => {
          const x = LEFT + index * slot
          const centre = x + slot / 2
          let base = 0
          const isSelected = selected === day.date
          return (
            <g
              key={day.date}
              role="button"
              tabIndex={0}
              data-testid={`bar-${day.date}`}
              aria-pressed={isSelected}
              aria-label={`${fromISO(day.date).getDate()}.${String(fromISO(day.date).getMonth() + 1).padStart(2, '0')}: ${dayReadout(day)}`}
              onClick={() => press(day.date)}
              onKeyDown={(event) => key(event, day.date)}
              className="cursor-pointer outline-none focus-visible:[&>rect:first-child]:stroke-accent"
            >
              <rect x={x} y={TOP} width={slot} height={plotH + BOTTOM} rx={4} fill={isSelected ? '#E6F7FB' : 'transparent'} />
              {SERIES.map((s) => {
                const value = day[s.key]
                if (value === 0) return null
                const from = base
                base += value
                return (
                  <rect
                    key={s.key}
                    x={centre - bar / 2}
                    y={y(base)}
                    width={bar}
                    height={Math.max(2, y(from) - y(base) - 1)}
                    rx={2}
                    fill={s.color}
                    stroke={s.edge}
                  />
                )
              })}
              {day.missed > 0 && <rect x={centre - bar / 2} y={y(base)} width={bar} height={CAP} rx={1} fill="#EF4444" />}
              {(days.length - 1 - index) % labelEvery === 0 && (
                <text x={centre} y={HEIGHT - 8} textAnchor="middle" fontSize="12" fontWeight={isSelected ? 600 : 400} fill={isSelected ? '#1E293B' : '#64748B'}>
                  {axisLabel(day.date, days.length)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
