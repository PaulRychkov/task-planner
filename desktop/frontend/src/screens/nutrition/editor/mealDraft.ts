import { nextUid } from '../../../lib/uid'
import { atTime, clock } from '../../../wellness'
import type { DishView, FoodHit, FoodItem, Meal, RecordRow } from '../../../wellness'
import { kindByClock } from '../nutritionText'

export interface Portion {
  grams: number
  nutrients: FoodItem['nutrients']
}

export interface EditItem extends FoodItem {
  uid: number
  measured?: Portion
}

export interface MealDraft {
  title: string
  kind: Meal['kind']
  day: string
  time: string
  items: EditItem[]
  photo?: string
}

const DEFAULT_GRAMS = 100

export const editItem = (item: FoodItem): EditItem => ({ ...item, uid: nextUid() })

export const blankItem = (): EditItem => editItem({ name: '', grams: DEFAULT_GRAMS, nutrients: {} })

export function itemOfFood(food: FoodHit): FoodItem {
  const grams = food.portions?.[0]?.grams ?? DEFAULT_GRAMS
  const nutrients = Object.fromEntries(Object.entries(food.per_100).map(([key, v]) => [key, Math.round(v * grams * 10) / 1000]))
  return { name: food.name, grams, food_id: food.id, basis: 'table', nutrients }
}

export function scale(item: EditItem, grams: number): EditItem {
  const measured = item.measured ?? (item.grams > 0 ? { grams: item.grams, nutrients: item.nutrients } : undefined)
  if (!measured) return { ...item, grams }
  const k = grams / measured.grams
  const nutrients = Object.fromEntries(Object.entries(measured.nutrients).map(([key, v]) => [key, Math.round(v * k * 100) / 100]))
  return { ...item, grams, nutrients, measured }
}

export function withNutrient(item: EditItem, key: string, value: number | undefined): EditItem {
  const nutrients = { ...item.nutrients }
  if (value === undefined) delete nutrients[key]
  else nutrients[key] = value
  return { ...item, nutrients, measured: undefined }
}

export function draftOf(record: RecordRow<Meal> | undefined, preset: DishView | undefined, seed: FoodItem | undefined, date: string): MealDraft {
  const items = record?.data.items ?? preset?.items ?? (seed ? [seed] : [])
  return {
    title: record?.data.title ?? preset?.title ?? seed?.name ?? '',
    kind: record?.data.kind || kindByClock(),
    day: record?.date ?? date,
    time: record?.at ? clock(record.at) : clock(new Date().toISOString()),
    items: items.map(editItem),
    photo: record?.data.photo ?? preset?.photo,
  }
}

const plainItem = (it: EditItem): FoodItem => ({
  name: it.name,
  grams: it.grams,
  food_id: it.food_id,
  basis: it.basis,
  estimated: it.estimated,
  approx: it.approx,
  nutrients: it.nutrients,
})

export function toMeal(draft: MealDraft, record: RecordRow<Meal> | undefined) {
  const data: Meal = {
    title: draft.title,
    kind: draft.kind,
    items: draft.items.map(plainItem),
    photo: draft.photo,
    total: {},
    grams: 0,
    score: null,
    source: record?.data.source ?? 'app',
    note: record?.data.note,
  }
  return { date: draft.day, at: atTime(draft.day, draft.time), data }
}
