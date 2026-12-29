import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from './cn'

export const MARK_SLOT = 'ml-1 flex h-12 w-12 shrink-0 items-center justify-center md:ml-2 md:h-9 md:w-9'

export const DONE_TONE = 'border-light bg-tint text-accent'

export function Mark({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn(MARK_SLOT, className)}>{children}</span>
}

export function DoneMark() {
  return (
    <Mark>
      <span className={cn('flex h-7 w-7 items-center justify-center rounded-full border-2', DONE_TONE)} aria-hidden>
        <Check size={18} />
      </span>
    </Mark>
  )
}
