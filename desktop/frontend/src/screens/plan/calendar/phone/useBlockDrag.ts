import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { durationOf, startOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import type { Lifted } from '../grid/HourColumn'
import { DAY_MINUTES, MOVE_STEP_MINUTES, SLOT_MINUTES, type GridScale } from '../grid/scale'

const HOLD_MS = 380
const SLOP_PX = 8
const EDGE_PX = 56
const MAX_SCROLL_PX = 12
const CLICK_GUARD_MS = 400

interface Session {
  active: boolean
  finish: (commit: boolean) => void
}

export interface BlockDrag {
  lifted: Lifted | null
  press: (event: PointerEvent<HTMLElement>, occurrence: Occurrence) => void
  active: () => boolean
  clickAllowed: () => boolean
}

export function useBlockDrag(scroller: RefObject<HTMLDivElement>, scale: GridScale, onDrop: (occurrence: Occurrence, start: number) => void): BlockDrag {
  const [lifted, setLifted] = useState<Lifted | null>(null)
  const session = useRef<Session | null>(null)
  const swallowing = useRef(false)
  const latest = useRef({ scale, onDrop })
  latest.current = { scale, onDrop }

  useEffect(() => {
    const node = scroller.current
    if (!node) return
    const hold = (event: TouchEvent) => {
      if (session.current?.active && event.cancelable) event.preventDefault()
    }
    node.addEventListener('touchmove', hold, { passive: false })
    return () => {
      node.removeEventListener('touchmove', hold)
      session.current?.finish(false)
    }
  }, [scroller])

  const press = useCallback(
    (event: PointerEvent<HTMLElement>, occurrence: Occurrence) => {
      const scroll = scroller.current
      if (!scroll || !event.isPrimary || event.button !== 0) return
      session.current?.finish(false)

      const pointer = event.pointerId
      const origin = { x: event.clientX, y: event.clientY }
      const from = startOf(occurrence)!
      const latestStart = DAY_MINUTES - Math.min(DAY_MINUTES, durationOf(occurrence) || SLOT_MINUTES)
      let y = event.clientY
      let scrollFrom = 0
      let start = from
      let frame = 0

      const place = () => {
        const shift = y - origin.y + scroll.scrollTop - scrollFrom
        const raw = from + (shift / latest.current.scale.hourPx) * 60
        const snapped = Math.abs(shift) < SLOP_PX ? from : Math.max(0, Math.min(latestStart, Math.round(raw / MOVE_STEP_MINUTES) * MOVE_STEP_MINUTES))
        if (snapped === start) return
        start = snapped
        setLifted({ id: occurrence.id, date: occurrence.date, start })
      }

      const autoScroll = () => {
        const box = scroll.getBoundingClientRect()
        const above = box.top + EDGE_PX - y
        const below = y - (box.bottom - EDGE_PX)
        const speed = above > 0 ? -Math.min(MAX_SCROLL_PX, above / 4) : below > 0 ? Math.min(MAX_SCROLL_PX, below / 4) : 0
        if (speed !== 0) {
          scroll.scrollTop += speed
          place()
        }
        frame = requestAnimationFrame(autoScroll)
      }

      const timer = setTimeout(() => {
        current.active = true
        scrollFrom = scroll.scrollTop
        setLifted({ id: occurrence.id, date: occurrence.date, start })
        navigator.vibrate?.(12)
        frame = requestAnimationFrame(autoScroll)
      }, HOLD_MS)

      const move = (e: globalThis.PointerEvent) => {
        if (e.pointerId !== pointer) return
        y = e.clientY
        if (current.active) place()
        else if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > SLOP_PX) current.finish(false)
      }
      const up = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointer) current.finish(true)
      }
      const cancel = (e: globalThis.PointerEvent) => {
        if (e.pointerId === pointer) current.finish(false)
      }

      const current: Session = {
        active: false,
        finish: (commit) => {
          clearTimeout(timer)
          cancelAnimationFrame(frame)
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          window.removeEventListener('pointercancel', cancel)
          session.current = null
          if (!current.active) return
          swallowing.current = true
          setTimeout(() => {
            swallowing.current = false
          }, CLICK_GUARD_MS)
          setLifted(null)
          if (commit && start !== from) latest.current.onDrop(occurrence, start)
        },
      }
      session.current = current
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
    },
    [scroller],
  )

  const active = useCallback(() => session.current?.active === true, [])
  const clickAllowed = useCallback(() => !swallowing.current, [])

  return { lifted, press, active, clickAllowed }
}
