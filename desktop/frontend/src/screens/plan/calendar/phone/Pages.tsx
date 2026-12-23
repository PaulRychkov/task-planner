import type { ReactNode } from 'react'
import { cn } from '../../../../ui'

export interface PageInfo {
  anchor: string
  offset: -1 | 0 | 1
  live: boolean
}

interface PagesProps {
  anchors: [string, string, string]
  className?: string
  pageClassName?: string
  children: (page: PageInfo) => ReactNode
}

const PLACE = { [-1]: 'absolute inset-y-0 right-full w-full', 0: 'relative h-full w-full', 1: 'absolute inset-y-0 left-full w-full' }

const OFFSETS = [-1, 0, 1] as const

export function Pages({ anchors, className, pageClassName, children }: PagesProps) {
  return (
    <div className={cn('overflow-clip', className)}>
      <div data-swipe-track className="relative h-full will-change-transform">
        {OFFSETS.map((offset) => {
          const anchor = anchors[offset + 1]
          return (
            <div key={anchor} className={cn(PLACE[offset], pageClassName)} aria-hidden={offset !== 0 || undefined}>
              {children({ anchor, offset, live: offset === 0 })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
