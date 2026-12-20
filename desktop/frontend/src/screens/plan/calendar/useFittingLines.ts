import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

export function useFittingLines(height: number): [RefObject<HTMLButtonElement>, number] {
  const ref = useRef<HTMLButtonElement>(null)
  const [lines, setLines] = useState(1)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const style = getComputedStyle(node)
    const size = parseFloat(style.fontSize)
    const lineHeight = parseFloat(style.lineHeight) || size * 1.34
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    setLines(Math.max(1, Math.floor((height - padding) / lineHeight)))
  }, [height])
  return [ref, lines]
}
