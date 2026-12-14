import { useEffect, useState, type ReactNode } from 'react'
import { Minus, Plus, X } from 'lucide-react'

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center md:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[94vh] w-full flex-col rounded-t-2xl bg-surface shadow-xl md:rounded-2xl ${wide ? 'md:max-w-3xl' : 'md:max-w-xl'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 md:px-5">
          <h2 className="min-w-0 truncate text-base font-semibold">{title}</h2>
          <button className="btn-ghost ml-auto px-2" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">{footer}</div>}
      </div>
    </div>
  )
}

export function NumberInput({ value, onChange, className = '', placeholder }: { value: number | undefined; onChange: (v: number | undefined) => void; className?: string; placeholder?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      className={className}
      inputMode="decimal"
      placeholder={placeholder}
      value={draft ?? (value === undefined ? '' : String(value).replace('.', ','))}
      onChange={(e) => {
        const text = e.target.value
        const v = Number(text.replace(',', '.'))
        if (Number.isNaN(v)) return
        setDraft(text)
        onChange(text.trim() === '' ? undefined : v)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, suffix, testid }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; suffix?: string; testid?: string }) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  return (
    <span className="inline-flex items-center rounded-xl border border-slate-200 bg-surface" data-testid={testid}>
      <button type="button" className="px-2 py-1.5 text-muted hover:text-primary-dark" onClick={() => onChange(clamp(value - step))} aria-label="Меньше">
        <Minus size={14} />
      </button>
      <NumberInput
        className="w-12 bg-transparent py-1 text-center text-sm font-semibold tabular-nums outline-none"
        value={value === 0 ? undefined : value}
        placeholder="0"
        onChange={(v) => onChange(clamp(v ?? 0))}
      />
      {suffix && <span className="pr-1 text-xs text-muted">{suffix}</span>}
      <button type="button" className="px-2 py-1.5 text-muted hover:text-primary-dark" onClick={() => onChange(clamp(value + step))} aria-label="Больше">
        <Plus size={14} />
      </button>
    </span>
  )
}

export function Chip({ on, onClick, children, testid }: { on: boolean; onClick: () => void; children: ReactNode; testid?: string }) {
  return (
    <button
      type="button"
      data-testid={testid}
      aria-pressed={on}
      onClick={onClick}
      className={`rounded-xl border px-3 py-1.5 text-sm transition-colors ${
        on ? 'border-primary bg-primary/10 font-medium text-primary-dark' : 'border-slate-200 bg-surface text-muted hover:border-primary hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { key: T; title: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          data-testid={`tab-${o.key}`}
          onClick={() => onChange(o.key)}
          className={`shrink-0 rounded-[10px] px-3.5 py-1.5 text-sm font-medium transition-colors ${value === o.key ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}
        >
          {o.title}
        </button>
      ))}
    </div>
  )
}

export function Bar({ value, target, tone }: { value: number; target: number; tone?: 'ok' | 'bad' | 'plain' }) {
  const share = target > 0 ? Math.min(100, (value / target) * 100) : 0
  const color = tone === 'bad' ? 'bg-danger' : tone === 'ok' ? 'bg-success' : 'bg-primary'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${share}%` }} />
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-6 text-center text-sm text-muted">{children}</div>
}

export function Fail({ text }: { text: string | null }) {
  return text ? <div className="card border-danger/30 px-4 py-2.5 text-sm text-danger">{text}</div> : null
}

export const failText = (e: unknown) => (e instanceof Error ? e.message : String(e))
