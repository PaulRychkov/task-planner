import { count } from '../../lib/format'
import { dateLabel } from '../../lib/dates'
import { num } from '../../wellness'
import type { Goal, GoalView } from '../../wellness'

export const AREAS: { key: string; title: string }[] = [
  { key: 'body', title: 'Тело' },
  { key: 'sport', title: 'Спорт' },
  { key: 'nutrition', title: 'Питание' },
  { key: 'day', title: 'Режим дня' },
  { key: 'work', title: 'Работа' },
  { key: 'other', title: 'Другое' },
]

export const METRICS: { key: string; title: string; unit: string; area: string }[] = [
  { key: 'body.weight', title: 'Вес', unit: 'кг', area: 'body' },
  { key: 'body.fat', title: 'Жир', unit: '%', area: 'body' },
  { key: 'body.lean', title: 'Сухая масса', unit: 'кг', area: 'body' },
  { key: 'sport.workouts_week', title: 'Тренировок за 7 дней', unit: '', area: 'sport' },
  { key: 'nutrition.kcal', title: 'Калорий в день', unit: 'ккал', area: 'nutrition' },
  { key: 'nutrition.protein', title: 'Белка в день', unit: 'г', area: 'nutrition' },
  { key: 'nutrition.fiber', title: 'Клетчатки в день', unit: 'г', area: 'nutrition' },
  { key: 'nutrition.salt', title: 'Соли в день', unit: 'г', area: 'nutrition' },
]

export const STATUS_TEXT: Record<Goal['status'], string> = {
  active: 'Идёт',
  done: 'Достигнута',
  dropped: 'Больше не нужна',
}

export const areaTitle = (key: string): string => AREAS.find((a) => a.key === key)?.title ?? 'Другое'

export const has = (v: number | null | undefined): v is number => v !== null && v !== undefined

export function parseFigure(text: string): number | null {
  const v = Number(text.replace(',', '.'))
  return text.trim() === '' || Number.isNaN(v) ? null : v
}

export const figureText = (v: number | null | undefined): string => (has(v) ? String(v) : '')

export function figuresOf(g: Goal): string {
  const unit = g.unit ? ` ${g.unit}` : ''
  if (has(g.target)) return `${has(g.current) ? num(g.current, 1) : '?'} → ${num(g.target, 1)}${unit}`
  return has(g.current) ? `${num(g.current, 1)}${unit}` : ''
}

export function deadlineOf(view: GoalView): string {
  const { goal, days_left: left } = view
  if (!goal.deadline) return ''
  let tail = ''
  if (goal.status === 'active' && left !== null && left >= 0) tail = left === 0 ? ', срок сегодня' : `, осталось ${count(left, 'день', 'дня', 'дней')}`
  return `До ${dateLabel(goal.deadline)}${tail}`
}

export const isDone = (view: GoalView): boolean => view.progress !== null && view.progress >= 1
