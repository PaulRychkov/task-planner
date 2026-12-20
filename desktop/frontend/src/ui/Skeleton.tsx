import { useEffect, useState } from 'react'

const SHOW_AFTER_MS = 1000
const WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6']

export function Skeleton({ rows = 4 }: { rows?: number }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  if (!visible) return <div className="h-64" aria-hidden />
  return (
    <div data-testid="skeleton" className="space-y-3 px-4 py-4" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-6 w-6 shrink-0 rounded-full bg-fill" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className={`h-4 rounded-md bg-fill ${WIDTHS[i % WIDTHS.length]}`} />
            <div className="h-3 w-1/3 rounded-md bg-fill" />
          </div>
        </div>
      ))}
    </div>
  )
}
