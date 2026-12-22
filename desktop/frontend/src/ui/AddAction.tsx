import { Plus } from 'lucide-react'
import { Button, IconButton } from './Button'
import { useDesktop } from './useMedia'

interface AddActionProps {
  label: string
  onClick: () => void
  testid: string
}

export function AddAction({ label, onClick, testid }: AddActionProps) {
  const desktop = useDesktop()
  if (desktop) {
    return (
      <Button variant="primary" icon={Plus} onClick={onClick} data-testid={testid}>
        {label}
      </Button>
    )
  }
  return <IconButton icon={Plus} label={label} tone="tonal" onClick={onClick} data-testid={testid} />
}
