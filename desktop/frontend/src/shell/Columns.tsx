import type { ReactNode } from 'react'

interface ColumnsProps {
  side: ReactNode
  children: ReactNode
}

export function Columns({ side, children }: ColumnsProps) {
  return (
    <div className="min-[1100px]:grid min-[1100px]:grid-cols-[minmax(0,1fr)_340px] min-[1100px]:items-start min-[1100px]:gap-8">
      <div className="min-w-0 max-w-[720px] min-[1100px]:max-w-none">{children}</div>
      <aside className="mt-6 min-w-0 max-w-[720px] min-[1100px]:mt-0 min-[1100px]:max-w-none">{side}</aside>
    </div>
  )
}
