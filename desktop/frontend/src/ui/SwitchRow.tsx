import type { ReactNode } from 'react'
import { Row } from './Row'
import { Switch } from './Field'

interface SwitchRowProps {
  title: string
  secondary?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  testid?: string
  dense?: boolean
  indent?: boolean
  className?: string
}

export function SwitchRow({ title, secondary, checked, onChange, disabled, testid, dense, indent, className }: SwitchRowProps) {
  return (
    <Row
      title={title}
      secondary={secondary}
      muted={disabled}
      dense={dense}
      wrap
      leading={indent ? <span className="w-4" aria-hidden /> : undefined}
      className={className}
      trailing={<Switch checked={checked} onChange={onChange} label={title} disabled={disabled} testid={testid} />}
    />
  )
}
