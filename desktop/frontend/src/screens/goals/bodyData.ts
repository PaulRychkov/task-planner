import { num } from '../../wellness'
import type { BodyPoint, BodySummary } from '../../wellness'

export interface Series {
  key: string
  title: string
  label: string
  unit: string
}

export const SERIES: Series[] = [
  { key: 'weight', title: 'Вес', label: 'Вес', unit: 'кг' },
  { key: 'fat', title: 'Жир', label: 'Жир', unit: '%' },
  { key: 'lean', title: 'Сухая масса', label: 'Сухая', unit: 'кг' },
  { key: 'resting_hr', title: 'Пульс покоя', label: 'Пульс', unit: 'уд/мин' },
]

export const ACTIVITY: { value: number; title: string }[] = [
  { value: 1.375, title: '1–2 тренировки в неделю' },
  { value: 1.55, title: '3–5 тренировок в неделю' },
  { value: 1.725, title: '6–7 тренировок в неделю' },
  { value: 1.9, title: 'Тяжёлый труд и спорт' },
]

const DAY_MS = 86400000
const WEEK_DAYS = 7
const SPAN_LEAST_DAYS = 3
const SPAN_MOST_DAYS = 21
const STEADY = 0.05

export function weeklyChange(points: BodyPoint[] | undefined): number | null {
  if (!points || points.length < 2) return null
  const last = points[points.length - 1]
  const lastAt = Date.parse(last.at)
  const ago = (p: BodyPoint) => (lastAt - Date.parse(p.at)) / DAY_MS
  const older = points.slice(0, -1).filter((p) => ago(p) >= SPAN_LEAST_DAYS && ago(p) <= SPAN_MOST_DAYS)
  if (older.length === 0) return null
  const base = older.reduce((best, p) => (Math.abs(ago(p) - WEEK_DAYS) < Math.abs(ago(best) - WEEK_DAYS) ? p : best))
  return ((last.value - base.value) / ago(base)) * WEEK_DAYS
}

export function directionOf(change: number | null): 'up' | 'down' | 'flat' | null {
  if (change === null) return null
  if (Math.abs(change) < STEADY) return 'flat'
  return change > 0 ? 'up' : 'down'
}

export function hasBodyData(body: BodySummary): boolean {
  return body.weight !== null || SERIES.some((s) => (body.history[s.key]?.length ?? 0) > 0)
}

export function changeText(change: number | null, unit: string): string | undefined {
  if (change === null) return undefined
  if (Math.abs(change) < STEADY) return 'за неделю без изменений'
  return `${change > 0 ? '+' : '−'}${num(Math.abs(change), 1)} ${unit} за неделю`
}

export function expenseText(body: BodySummary): string[] {
  const rest = Math.max(0, body.tdee - body.bmr)
  const lines = [`Столько калорий тело тратит за сутки: около ${num(body.tdee)} ккал.`]
  if (body.bmr > 0) {
    lines.push(`Около ${num(body.bmr)} ккал из них уходит на обмен веществ в покое, ещё около ${num(rest)} ккал на движение и тренировки.`)
  }
  const level = ACTIVITY.find((a) => a.value === body.profile.activity)
  if (level) lines.push(`Принята активность: ${level.title.toLowerCase()}.`)
  lines.push('Если есть столько же, вес держится. Если меньше, он снижается, если больше, растёт.')
  return lines
}
