import { num, plural } from '../../wellness'
import type { DishView, FoodItem, Meal, Nutrients, Targets } from '../../wellness'

export const MEAL_KINDS: { key: Meal['kind']; title: string }[] = [
  { key: 'breakfast', title: 'Завтрак' },
  { key: 'lunch', title: 'Обед' },
  { key: 'dinner', title: 'Ужин' },
  { key: 'snack', title: 'Перекус' },
]

export const MODE: Record<string, string> = { lose: 'снижение жира', gain: 'набор', maintain: 'поддержание' }

export const GROUPS: { key: string; title: string }[] = [
  { key: 'macro', title: 'Основное' },
  { key: 'limit', title: 'Ограничивать' },
  { key: 'fat', title: 'Полезные жиры' },
  { key: 'mineral', title: 'Минералы' },
  { key: 'vitamin', title: 'Витамины' },
  { key: 'antioxidant', title: 'Антиоксиданты' },
  { key: 'other', title: 'Другое' },
]

export const HEADLINE: { key: string; title: string; unit: string }[] = [
  { key: 'kcal', title: 'Калории', unit: 'ккал' },
  { key: 'protein', title: 'Белки', unit: 'г' },
  { key: 'fat', title: 'Жиры', unit: 'г' },
  { key: 'carbs', title: 'Углеводы', unit: 'г' },
  { key: 'fiber', title: 'Клетчатка', unit: 'г' },
]

export const STATUS_WORD: Record<string, string> = {
  ok: 'В норме',
  low: 'Мало',
  bit_low: 'Чуть меньше нормы',
  high: 'Много',
}

export const MAIN_KEYS = ['kcal', 'protein', 'fat', 'carbs', 'fiber']

export const FULLY_KNOWN = 0.95

export const kindTitle = (kind: Meal['kind']): string => MEAL_KINDS.find((k) => k.key === kind)?.title ?? ''

export function kindByClock(): Meal['kind'] {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  return h < 22 ? 'dinner' : 'snack'
}

export const macroShort = (total: Nutrients, digits = 0): string =>
  `Б ${num(total.protein, digits)} · Ж ${num(total.fat, digits)} · У ${num(total.carbs, digits)}`

export const macroLine = (total: Nutrients): string => `${num(total.kcal)} ккал · ${macroShort(total)}`

export const fine = (v: number): number => (v < 10 ? 1 : 0)

const fineNum = (v: number | undefined): string => num(v, fine(v ?? 0))

export const macroFine = (total: Nutrients): string => `Б ${fineNum(total.protein)} · Ж ${fineNum(total.fat)} · У ${fineNum(total.carbs)}`

export const gramsText = (v: number | undefined): string => `${fineNum(v)} г`

export const timesText = (n: number): string => (n > 0 ? `${n} ${plural(n, 'раз', 'раза', 'раз')}` : '')

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

export function modeLine(targets: Targets): string {
  const deficit = targets.deficit > 0 ? `, дефицит ${num(targets.deficit)} ккал` : targets.deficit < 0 ? `, профицит ${num(-targets.deficit)} ккал` : ''
  const why = targets.why ? ` ${capital(targets.why)}.` : ''
  return `Норма: ${MODE[targets.mode] ?? targets.mode}${deficit}.${why}`
}

export function itemAmount(item: FoodItem): string {
  const grams = `${num(item.grams)} г`
  return item.estimated || item.approx ? `≈ ${grams}` : grams
}

export function figureOf(dish: DishView, order: string): string {
  const t = dish.total
  const per100 = (key: string) => num(((t[key] ?? 0) / Math.max(1, t.kcal ?? 0)) * 100, 1)
  switch (order) {
    case 'density':
      return `${num(dish.density)} ккал в 100 г`
    case 'protein':
      return `${per100('protein')} г белка на 100 ккал`
    case 'fiber':
      return `${per100('fiber')} г клетчатки на 100 ккал`
    case 'salt':
      return `${num(t.salt, 1)} г соли`
    case 'saturated':
      return `${num(t.saturated, 1)} г насыщенных`
    case 'sugar':
      return `${num(t.added_sugar, 1)} г добавленного сахара`
  }
  return ''
}
