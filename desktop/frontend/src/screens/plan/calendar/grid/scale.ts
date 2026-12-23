import { useLayoutEffect, useState } from 'react'
import { minutesToTime } from '../../../../lib/dates'

export interface TextMetrics {
  linePx: number
  gutterPx: number
}

export interface GridScale extends TextMetrics {
  hourPx: number
  first: number
  last: number
  shortestMinutes: number
}

export const DAY_MINUTES = 24 * 60
export const SLOT_MINUTES = 30
export const MOVE_STEP_MINUTES = 15

const DEFAULT_METRICS: TextMetrics = { linePx: 16, gutterPx: 48 }
const GUTTER_PADDING_PX = 14

export const topOf = (scale: GridScale, minutes: number): number => ((minutes - scale.first * 60) / 60) * scale.hourPx

export const heightOf = (scale: GridScale): number => (scale.last - scale.first) * scale.hourPx

export const minutesAt = (scale: GridScale, y: number): number => scale.first * 60 + (y / scale.hourPx) * 60

export const rangeText = (start: number, length: number): string =>
  length > 0 ? `${minutesToTime(start)}–${minutesToTime((start + length) % DAY_MINUTES)}` : minutesToTime(start)

export const clampLines = (lines: number) => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }) as const

export function useTextMetrics(): TextMetrics {
  const [metrics, setMetrics] = useState<TextMetrics>(DEFAULT_METRICS)
  useLayoutEffect(() => {
    const probe = document.createElement('span')
    probe.className = 'text-caption font-semibold tabular-nums'
    probe.textContent = '00:00'
    probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none'
    document.body.appendChild(probe)
    const measure = () => {
      const { width, height } = probe.getBoundingClientRect()
      if (height === 0) return
      const gutterPx = Math.ceil(width) + GUTTER_PADDING_PX
      setMetrics((current) => (current.linePx === height && current.gutterPx === gutterPx ? current : { linePx: height, gutterPx }))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(probe)
    measure()
    return () => {
      observer.disconnect()
      probe.remove()
    }
  }, [])
  return metrics
}
