import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { MONTHS_RU_GEN, fromISO, weekdayOf } from '../../lib/dates'
import { Progress, cn } from '../../ui'

interface PanelProps {
  children: ReactNode
  className?: string
  testid?: string
}

export function Panel({ children, className, testid }: PanelProps) {
  return (
    <section data-testid={testid} className={cn('rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none p-4 md:rounded-xl', className)}>
      {children}
    </section>
  )
}

export interface Stat {
  label: string
  value: ReactNode
  testid?: string
}

const COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }

export function StatTiles({ items, testid, className }: { items: Stat[]; testid?: string; className?: string }) {
  return (
    <dl data-testid={testid} className={cn('grid gap-2', COLUMNS[Math.min(4, Math.max(1, items.length))], className)}>
      {items.map((item) => (
        <div key={item.label} data-testid={item.testid} className="min-w-0 rounded-xl bg-fill px-3 py-2">
          <dt className="truncate text-caption text-muted">{item.label}</dt>
          <dd className="truncate text-section font-semibold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

interface PillProps {
  children: ReactNode
  tone?: 'plain' | 'accent'
  className?: string
}

export function Pill({ children, tone = 'plain', className }: PillProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center rounded-xl px-3 py-1 text-secondary',
        tone === 'accent' ? 'bg-tint text-ink' : 'bg-fill text-ink2',
        className,
      )}
    >
      {children}
    </span>
  )
}

export const PillRow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('flex flex-wrap gap-2', className)}>{children}</div>
)

interface MeterProps {
  label: ReactNode
  text: ReactNode
  value: number
  target: number
  tone?: 'plain' | 'ok' | 'bad'
  testid?: string
  note?: ReactNode
  ariaLabel?: string
}

export function Meter({ label, text, value, target, tone = 'plain', testid, note, ariaLabel }: MeterProps) {
  return (
    <div data-testid={testid}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 break-words text-body text-ink">{label}</span>
        <span className="shrink-0 text-secondary tabular-nums text-ink2">{text}</span>
      </div>
      <div className="mt-1.5">
        <Progress value={value} target={target} tone={tone} thin label={ariaLabel ?? (typeof label === 'string' ? label : undefined)} />
      </div>
      {note && <p className="mt-1 break-words text-secondary text-muted">{note}</p>}
    </div>
  )
}

export const shortMonth = (date: string): string => MONTHS_RU_GEN[fromISO(date).getMonth()].slice(0, 3)

export function DateBadge({ date, className }: { date: string; className?: string }) {
  return (
    <span className={cn('flex w-12 shrink-0 flex-col items-center leading-tight', className)}>
      <span className="text-caption text-muted">{weekdayOf(date)}</span>
      <span className="text-section font-semibold tabular-nums">{fromISO(date).getDate()}</span>
      <span className="text-caption text-muted">{shortMonth(date)}</span>
    </span>
  )
}

export function Tick({ on }: { on: boolean }) {
  return (
    <span
      className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', on ? 'border-accent bg-accent text-white' : 'border-muted bg-surface')}
      aria-hidden
    >
      {on && <Check size={16} />}
    </span>
  )
}

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export function splitLabel(title: string): { label: string; text: string } {
  const match = title.match(/^([^:]{1,24}):\s*(.+)$/)
  if (!match) return { label: '', text: title }
  return { label: match[1].trim(), text: capital(match[2].trim()) }
}

export const round = (value: number | undefined, digits = 0): number => {
  const factor = 10 ** digits
  return Math.round((value ?? 0) * factor) / factor
}
