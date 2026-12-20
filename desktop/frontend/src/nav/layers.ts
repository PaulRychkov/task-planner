import { useEffect, useRef } from 'react'

interface Layer {
  close: () => void
}

const stack: Layer[] = []
let scrollLocks = 0

function lockScroll(delta: number): void {
  scrollLocks += delta
  document.documentElement.style.overflow = scrollLocks > 0 ? 'hidden' : ''
}

export const hasOpenLayer = (): boolean => stack.length > 0

export function closeTopLayer(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.close()
  return true
}

export function useLayer(open: boolean, requestClose: () => void): void {
  const latest = useRef(requestClose)
  latest.current = requestClose
  useEffect(() => {
    if (!open) return
    const layer: Layer = { close: () => latest.current() }
    stack.push(layer)
    lockScroll(1)
    return () => {
      stack.splice(stack.indexOf(layer), 1)
      lockScroll(-1)
    }
  }, [open])
}
