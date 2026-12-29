import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './cn'

interface DisclosureProps {
  title: string
  children: ReactNode
  defaultOpen?: boolean
  testid?: string
}

export function Disclosure({ title, children, defaultOpen = false, testid }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        data-testid={testid}
        onClick={() => setOpen(!open)}
        className="flex min-h-control w-full items-center justify-between gap-3 rounded-xl text-section font-semibold md:min-h-control-md"
      >
        <span className="min-w-0 flex-1 text-left">{title}</span>
        <ChevronDown size={20} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="mt-2 space-y-5">{children}</div>}
    </div>
  )
}
