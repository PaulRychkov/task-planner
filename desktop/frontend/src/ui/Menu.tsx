import { useState, type ReactNode } from 'react'
import { Check, Ellipsis, type LucideIcon } from 'lucide-react'
import { useLayer } from '../nav/layers'
import { IconButton } from './Button'
import { cn } from './cn'
import { Sheet } from './Sheet'
import { useDesktop } from './useMedia'

export interface MenuItem {
  key: string
  label: string
  onSelect: () => void
  icon?: LucideIcon
  danger?: boolean
  selected?: boolean
  disabled?: boolean
  testid?: string
}

interface TriggerProps {
  open: boolean
  toggle: () => void
}

interface MenuProps {
  items: MenuItem[]
  label: string
  title?: string
  trigger?: (props: TriggerProps) => ReactNode
  testid?: string
}

function ItemButton({ item, close, touch }: { item: MenuItem; close: () => void; touch: boolean }) {
  const Icon = item.icon
  return (
    <button
      type="button"
      role="menuitem"
      disabled={item.disabled}
      data-testid={item.testid}
      onClick={() => {
        close()
        item.onSelect()
      }}
      className={cn(
        'flex w-full items-center gap-3 px-4 text-left text-body transition-colors active:bg-tint hover:bg-fill disabled:text-muted',
        touch ? 'min-h-14' : 'min-h-9',
        item.selected && 'font-semibold',
      )}
    >
      {Icon && <Icon size={20} className={cn('shrink-0', item.danger ? 'text-danger' : 'text-ink2')} aria-hidden />}
      <span className="min-w-0 flex-1">{item.label}</span>
      {item.selected && <Check size={20} className="shrink-0 text-accent" aria-hidden />}
    </button>
  )
}

export function Menu({ items, label, title, trigger, testid }: MenuProps) {
  const desktop = useDesktop()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const toggle = () => setOpen((value) => !value)
  useLayer(open && desktop, close)

  return (
    <div className="relative inline-flex" data-testid={testid}>
      {trigger ? trigger({ open, toggle }) : <IconButton icon={Ellipsis} label={label} onClick={toggle} aria-expanded={open} />}
      {open && desktop && (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-40 cursor-default" onClick={close} />
          <div role="menu" aria-label={label} className="absolute right-0 top-full z-50 mt-1 w-60 rounded-2xl bg-surface py-2 shadow-float animate-fade-in">
            {items.map((item) => (
              <ItemButton key={item.key} item={item} close={close} touch={false} />
            ))}
          </div>
        </>
      )}
      {open && !desktop && (
        <Sheet title={title ?? label} onClose={close}>
          <div role="menu" className="pb-2">
            {items.map((item) => (
              <ItemButton key={item.key} item={item} close={close} touch />
            ))}
          </div>
        </Sheet>
      )}
    </div>
  )
}
