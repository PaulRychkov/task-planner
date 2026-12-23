import type { ReactNode } from 'react'

export function PlanBar({ tabs, children }: { tabs: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-[52px] flex-wrap items-center gap-x-2 px-2">
      <div className="min-w-max basis-[208px]">{tabs}</div>
      <div className="ml-auto flex shrink-0 items-center gap-1">{children}</div>
    </div>
  )
}
