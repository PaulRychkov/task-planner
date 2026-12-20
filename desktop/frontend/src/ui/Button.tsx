import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from './cn'

export type ButtonVariant = 'primary' | 'tonal' | 'text' | 'danger'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white active:brightness-90 hover:brightness-95 disabled:bg-fill disabled:text-muted',
  tonal: 'bg-tint text-ink active:bg-tint-press hover:bg-tint-press disabled:bg-fill disabled:text-muted',
  text: 'text-accent active:bg-tint hover:bg-tint disabled:text-muted',
  danger: 'text-ink active:bg-fill hover:bg-fill disabled:text-muted',
}

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variant?: ButtonVariant
  icon?: LucideIcon
  block?: boolean
  children?: ReactNode
}

export function Button({ variant = 'tonal', icon: Icon, block, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-control items-center justify-center gap-2 rounded-xl px-4 py-2 text-body font-medium transition-colors md:min-h-control-md',
        'disabled:pointer-events-none',
        block && 'w-full',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {Icon && <Icon size={20} className={cn('shrink-0', variant === 'danger' && 'text-danger')} aria-hidden />}
      {children}
    </button>
  )
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  icon: LucideIcon
  label: string
  tone?: 'plain' | 'tonal'
}

export function IconButton({ icon: Icon, label, tone = 'plain', className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-ink transition-colors md:h-9 md:w-9',
        tone === 'tonal' ? 'bg-tint active:bg-tint-press hover:bg-tint-press' : 'active:bg-fill hover:bg-fill',
        'disabled:pointer-events-none disabled:text-muted',
        className,
      )}
      {...rest}
    >
      <Icon size={24} className="md:h-5 md:w-5" aria-hidden />
    </button>
  )
}

interface FabProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  icon: LucideIcon
  label: string
}

export function Fab({ icon: Icon, label, className, type = 'button', ...rest }: FabProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'fixed right-4 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-white shadow-float active:brightness-90 md:hidden',
        'bottom-[calc(5rem+env(safe-area-inset-bottom,0px))]',
        className,
      )}
      {...rest}
    >
      <Icon size={24} aria-hidden />
    </button>
  )
}
