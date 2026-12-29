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
  const [dock, setDock] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setDock(document.getElementById(ADD_DOCK_ID)), [desktop])
  if (desktop) {
    return (
      <Button variant="primary" icon={Plus} onClick={onClick} data-testid={testid}>
        {label}
      </Button>
    )
  }
  if (!dock) return null
  return createPortal(
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      data-testid={testid}
      className="absolute bottom-4 right-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-float active:brightness-90"
    >
      <Plus size={28} aria-hidden />
    </button>,
    dock,
  )
}
