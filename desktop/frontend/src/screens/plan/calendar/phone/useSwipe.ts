import { useEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'

export type Direction = -1 | 1

const SLOP_PX = 10
const AXIS_RATIO = 1.2
const COMMIT_SHARE = 0.25
const FLING_PX_PER_MS = 0.4
const SETTLE_MS = 220
const CLICK_GUARD_MS = 80

interface Gesture {
  pointer: number
  x: number
  y: number
  lastX: number
  lastAt: number
  speed: number
  sideways: boolean
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useSwipe(onShift: (direction: Direction) => void, blocked?: () => boolean): RefObject<HTMLDivElement> {
  const surface = useRef<HTMLDivElement>(null)
  const latest = useRef({ onShift, blocked })
  latest.current = { onShift, blocked }

  useEffect(() => {
    const node = surface.current
    if (!node) return
    let gesture: Gesture | null = null
    let settle: (() => void) | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let guardUntil = 0

    const place = (offset: string, animate: boolean) => {
      for (const track of node.querySelectorAll<HTMLElement>('[data-swipe-track]')) {
        track.style.transition = animate && !reducedMotion() ? `transform ${SETTLE_MS}ms cubic-bezier(0.2,0,0,1)` : 'none'
        track.style.transform = offset === '0px' ? '' : `translate3d(${offset},0,0)`
      }
    }

    const glide = (direction: Direction | 0) => {
      place(direction === 0 ? '0px' : `${-direction * 100}%`, true)
      settle = () => {
        clearTimeout(timer)
        settle = null
        if (direction !== 0) flushSync(() => latest.current.onShift(direction))
        place('0px', false)
      }
      timer = setTimeout(() => settle?.(), reducedMotion() ? 0 : SETTLE_MS)
    }

    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return
      settle?.()
      gesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastAt: event.timeStamp, speed: 0, sideways: false }
    }

    const move = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointer) return
      if (latest.current.blocked?.()) {
        gesture = null
        place('0px', false)
        return
      }
      const dx = event.clientX - gesture.x
      const dy = event.clientY - gesture.y
      if (!gesture.sideways) {
        if (Math.abs(dy) > SLOP_PX && Math.abs(dy) * AXIS_RATIO >= Math.abs(dx)) gesture = null
        else if (Math.abs(dx) > SLOP_PX && Math.abs(dx) > Math.abs(dy) * AXIS_RATIO) {
          gesture.sideways = true
          node.setPointerCapture(event.pointerId)
        }
        if (!gesture?.sideways) return
      }
      const elapsed = event.timeStamp - gesture.lastAt
      if (elapsed > 0) gesture.speed = (event.clientX - gesture.lastX) / elapsed
      gesture.lastX = event.clientX
      gesture.lastAt = event.timeStamp
      place(`${dx}px`, false)
    }

    const up = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointer) return
      const done = gesture
      gesture = null
      if (!done.sideways) return
      guardUntil = event.timeStamp + CLICK_GUARD_MS
      const dx = event.clientX - done.x
      const far = Math.abs(dx) > node.clientWidth * COMMIT_SHARE
      const flung = Math.abs(done.speed) > FLING_PX_PER_MS && Math.sign(done.speed) === Math.sign(dx)
      glide(far || flung ? (dx < 0 ? 1 : -1) : 0)
    }

    const cancel = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointer) return
      const sideways = gesture.sideways
      gesture = null
      if (sideways) glide(0)
    }

    const swallow = (event: Event) => {
      if (event.timeStamp > guardUntil) return
      event.stopPropagation()
      event.preventDefault()
    }

    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', cancel)
    node.addEventListener('click', swallow, true)
    return () => {
      clearTimeout(timer)
      node.removeEventListener('pointerdown', down)
      node.removeEventListener('pointermove', move)
      node.removeEventListener('pointerup', up)
      node.removeEventListener('pointercancel', cancel)
      node.removeEventListener('click', swallow, true)
    }
  }, [])

  return surface
}
