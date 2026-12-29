import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus } from 'lucide-react'
import { Button } from './Button'
import { useDesktop } from './useMedia'

export const ADD_DOCK_ID = 'add-dock'

interface AddActionProps {
  label: string
  onClick: () => void
  testid: string
}

export function AddAction({ label, onClick, testid }: AddActionProps) {
  const desktop = useDesktop()
  const [dock, setDock] = useState<HTMLElement | null>(() => document.getElementById(ADD_DOCK_ID))
  useLayoutEffect(() => setDock(document.getElementById(ADD_DOCK_ID)), [desktop])
  if (desktop) {
    return (
      <Button variant="primary" icon={Plus} onClick={onClick} data-testid={testid} className="whitespace-nowrap font-semibold">
        {label}
      </Button>
    )
  }
  if (!dock) return null
  return createPortal(
    <button
      type="button"
      onClick={onClick}
      data-testid={testid}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-body font-semibold text-white shadow-card active:brightness-90"
    >
      <Plus size={22} aria-hidden />
      {label}
    </button>,
    dock,
  )
}
