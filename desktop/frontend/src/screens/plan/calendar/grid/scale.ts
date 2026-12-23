import { useLayoutEffect, useState } from 'react'
import { minutesToTime } from '../../../../lib/dates'

export interface GridScale {
  hourPx: number
  linePx: number
  first: number
  last: number
  shortestMinutes: number
}

export const DAY_MINUTES = 24 * 60
export const SLOT_MINUTES = 30
export const MOVE_STEP_MINUTES = 15

export const GUTTER_CLASS = 'w-[4em] shrink-0 text-caption'

const DEFAULT_LINE_PX = 16

export const topOf = (scale: GridScale, minutes: number): number => ((minutes - scale.first * 60) / 60) * scale.hourPx

export const heightOf = (scale: GridScale): number => (scale.last - scale.first) * scale.hourPx

export const minutesAt = (scale: GridScale, y: number): number => scale.first * 60 + (y / scale.hourPx) * 60

export const rangeText = (start: number, length: number): string =>
  length > 0 ? `${minutesToTime(start)}–${minutesToTime((start + length) % DAY_MINUTES)}` : minutesToTime(start)

export const clampLines = (lines: number) => ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines }) as const

export function useLineHeight(): number {
  const [line, setLine] = useState(DEFAULT_LINE_PX)
  useLayoutEffect(() => {
    const probe = document.createElement('span')
    probe.className = 'text-caption'
    probe.textContent = 'Ау'
    probe.style.cssText = 'position:absolute;visibility:hidden;display:block'
    document.body.appendChild(probe)
    setLine(probe.getBoundingClientRect().height || DEFAULT_LINE_PX)
    probe.remove()
  }, [])
  return line
}
