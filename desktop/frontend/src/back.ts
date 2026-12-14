import { useEffect, useRef, type MutableRefObject } from 'react'

const opened: MutableRefObject<() => void>[] = []

function closeLast(): boolean {
  const last = opened[opened.length - 1]
  last?.current()
  return last !== undefined
}

window.addEventListener('app-back', (e) => {
  if (closeLast()) e.preventDefault()
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLast()
})

export function useBack(close: () => void, active = true): void {
  const act = useRef(close)
  act.current = close
  useEffect(() => {
    if (!active) return
    opened.push(act)
    return () => {
      opened.splice(opened.indexOf(act), 1)
    }
  }, [active])
}
