import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { ChevronDown, CircleAlert } from 'lucide-react'
import { cn } from './cn'

export const inputClass =
  'min-h-control w-full rounded-xl bg-surface px-3 text-body text-ink outline-none transition-colors placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:border-hairline disabled:bg-fill disabled:text-muted md:min-h-control-md'

const borderFor = (invalid?: boolean) => (invalid ? 'border-2 border-danger' : 'border border-muted')

interface FieldProps {
  label: string
  error?: string | null
  hint?: ReactNode
  children: (id: string) => ReactElement
  className?: string
}

export function Field({ label, error, hint, children, className }: FieldProps) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-secondary font-medium text-ink">
        {label}
      </label>
      {children(id)}
      {error ? (
        <p role="alert" className="mt-1 flex items-start gap-1 text-secondary text-ink">
          <CircleAlert size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-secondary text-muted">{hint}</p>
      )}
    </div>
  )
}

interface InvalidProps {
  invalid?: boolean
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & InvalidProps>(
  function TextInput({ invalid, className, ...rest }, ref) {
    return <input ref={ref} className={cn(inputClass, borderFor(invalid), 'py-2', className)} {...rest} />
  },
)

export function TextArea({ invalid, className, rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & InvalidProps) {
  return <textarea rows={rows} className={cn(inputClass, borderFor(invalid), 'resize-none py-2', className)} {...rest} />
}

export function Select({ invalid, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & InvalidProps) {
  return (
    <div className="relative">
      <select className={cn(inputClass, borderFor(invalid), 'appearance-none py-2 pr-10', className)} {...rest}>
        {children}
      </select>
      <ChevronDown size={20} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  )
}

interface NumberInputProps {
  value: number | undefined
  onChange: (value: number | undefined) => void
  className?: string
  placeholder?: string
  label?: string
  disabled?: boolean
  testid?: string
}

export function NumberInput({ value, onChange, className = '', placeholder, label, disabled, testid }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      className={className}
      inputMode="decimal"
      placeholder={placeholder}
      aria-label={label}
      disabled={disabled}
      data-testid={testid}
      value={draft ?? (value === undefined ? '' : String(value).replace('.', ','))}
      onChange={(event) => {
        const text = event.target.value
        const parsed = Number(text.replace(',', '.'))
        if (Number.isNaN(parsed)) return
        setDraft(text)
        onChange(text.trim() === '' ? undefined : parsed)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  testid?: string
}

export function Switch({ checked, onChange, label, disabled, testid }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      data-testid={testid}
      onClick={() => onChange(!checked)}
      className="mr-2.5 flex h-12 w-16 shrink-0 items-center justify-center disabled:opacity-50 md:h-9"
    >
      <span className={cn('flex h-8 w-[52px] items-center rounded-full p-1 transition-colors', checked ? 'bg-accent' : 'bg-muted')}>
        <span className={cn('h-6 w-6 rounded-full bg-white shadow-sm transition-transform', checked && 'translate-x-5')} />
      </span>
    </button>
  )
}
