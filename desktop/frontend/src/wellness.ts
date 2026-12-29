import { request } from './api'
import { invalidate } from './data/resource'
import { formatNumber, plural } from './lib/format'

export interface RecordRow<T> {
  id: string
  kind: string
  date: string | null
  at: string | null
  data: T
  created_at: string
  updated_at: string
}

export type RecordKind = 'program' | 'exercise' | 'workout' | 'body' | 'meal' | 'dish' | 'goal' | 'profile'

export interface Feature {
  key: string
  parent?: string
  title: string
  about?: string
  on: boolean
  active: boolean
}

export interface LoadType {
  key: string
  title: string
  subtypes: string[] | null
}

export interface PlannedExercise {
  name: string
  sets?: number
  reps?: string
  weight?: number
}

export interface PlannedGroup {
  name: string
  sets: number
  exercises: PlannedExercise[]
}

export interface ProgramDay {
  title: string
  weekday?: number
  groups: PlannedGroup[]
}

export interface Program {
  title: string
  type: string
  subtype: string
  active: boolean
  schedule: { mode: 'cycle' | 'weekdays'; weekdays: number[] | null }
  days: ProgramDay[]
  note?: string
}

export type SetKind = 'warmup' | 'work' | 'max'

export interface WorkoutSet {
  weight: number
  reps: number
  kind?: SetKind
}

export interface DoneExercise {
  name: string
  sets: number
  weight?: number
  reps?: number
  by_set?: WorkoutSet[]
  partial?: boolean
  note?: string
}

export interface DoneGroup {
  name: string
  order: number
  skipped?: boolean
  planned_sets?: number
  sets: number
  exercises: DoneExercise[]
  partial?: boolean
  note?: string
}

export type WorkoutStatus = 'measured' | 'confirmed' | 'skipped'

export interface Workout {
  title: string
  type: string
  subtype: string
  status: WorkoutStatus
  program_id?: string
  program_day?: number
  started_at?: string
  ended_at?: string
  source?: string
  groups: DoneGroup[]
  calories?: number
  avg_heart_rate?: number
  max_heart_rate?: number
  note?: string
}

export interface PlannedWorkout {
  date: string
  program_id: string
  program_day: number
  title: string
  type: string
  groups: PlannedGroup[]
}

export interface LastResult {
  name: string
  group: string
  date: string
  sets: number
  weight: number
  reps: number
  best: number
}

export interface SportSummary {
  date: string
  program: RecordRow<Program> | null
  planned: PlannedWorkout[]
  next: PlannedWorkout | null
  last: LastResult[]
  week: { group: string; sets: number; planned: number; partial?: boolean }[]
  workouts: number
  streak: number
}

export interface KnownExercise {
  name: string
  times: number
  own?: boolean
  last?: LastResult
}

export interface ExerciseGroup {
  group: string
  times: number
  exercises: KnownExercise[]
}

export type Nutrients = Record<string, number>

export interface FoodItem {
  name: string
  grams: number
  food_id?: string
  basis?: string
  estimated?: boolean
  approx?: boolean
  nutrients: Nutrients
}

export type MealVerdict = 'lower' | 'higher' | 'right'

export interface FoodHit {
  id: string
  name: string
  english?: string
  portions?: { name: string; grams: number }[]
  per_100: Nutrients
}

export interface Meal {
  title: string
  kind: '' | 'breakfast' | 'lunch' | 'dinner' | 'snack'
  items: FoodItem[]
  total: Nutrients
  grams: number
  photo?: string
  source?: string
  note?: string
  verdict?: { value: MealVerdict; at: string }
}

export interface NutrientDef {
  key: string
  title: string
  unit: string
  group: string
  kind: 'min' | 'max' | 'near' | 'info'
  ceiling?: number
}

export interface NutrientView extends NutrientDef {
  average: number
  target: number
  status: '' | 'ok' | 'low' | 'bit_low' | 'high'
  known: number
  from: { name: string; share: number }[]
}

export interface Targets {
  values: Nutrients
  mode: 'lose' | 'gain' | 'maintain'
  deficit: number
  why: string
}

export interface ScorePart {
  key: string
  title: string
  points: number
  max: number
  fact: number | null
  target: number
  unit: string
  note: string
}

export interface DietScore {
  score: number | null
  score_word?: string
  score_parts: ScorePart[]
  score_note?: string
}

export interface Overview extends DietScore {
  from: string
  to: string
  logged_days: number
  targets: Targets
  days: (DietScore & { date: string; meals: number; total: Nutrients; partial: boolean })[]
  nutrients: NutrientView[]
  findings: { key: string; status: string; text: string }[]
}

export interface DishView {
  title: string
  times: number
  last: string
  grams: number
  total: Nutrients
  items: FoodItem[]
  photo?: string
  density: number
  nutrient_density: number | null
  saved?: string
}

export interface DishOrder {
  key: string
  title: string
  about: string
}

export interface BodyPoint {
  at: string
  value: number
}

export interface Profile {
  sex: 'male' | 'female'
  birth_date?: string
  height?: number
  activity?: number
  extra_water?: number
  note?: string
}

export interface BodyMetric {
  weight?: number
  height?: number
  fat?: number
  lean?: number
  water?: number
  source?: string
  note?: string
}

export interface BodySummary {
  profile: Profile
  weight: BodyPoint | null
  height: BodyPoint | null
  fat: BodyPoint | null
  lean: BodyPoint | null
  resting_hr: BodyPoint | null
  fat_mass: number
  dry_lean: number
  bmr: number
  tdee: number
  weekly_trend: number | null
  history: Record<string, BodyPoint[]>
}

export interface Goal {
  title: string
  area: string
  metric?: string
  unit?: string
  start?: number | null
  current?: number | null
  target?: number | null
  deadline?: string
  status: 'active' | 'done' | 'dropped'
  author?: string
  details?: string
  log: { at: string; text: string; value?: number; by?: string }[]
}

export interface GoalView {
  id: string
  goal: Goal
  progress: number | null
  days_left: number | null
  updated_at: string
}

export interface DaySummary {
  date: string
  workouts: { id: string; title: string; type: string; status: WorkoutStatus; sets: number; partial?: boolean; minutes: number }[]
  planned: PlannedWorkout[]
  kcal: number
  protein: number
  meals: number
  weight: number
  fat: number
}

interface SaveInput<T> {
  date?: string | null
  at?: string | null
  data: T
}

const query = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
  const text = q.toString()
  return text ? '?' + text : ''
}

function mutated<T>(work: Promise<T>): Promise<T> {
  return work.then((value) => {
    invalidate()
    return value
  })
}

export const wellness = {
  features: () => request<Feature[]>('GET', '/api/v1/features'),
  switchFeature: (key: string, on: boolean) => request<Feature[]>('PUT', `/api/v1/features/${key}`, { on }),
  days: (from: string, to: string) => request<DaySummary[]>('GET', '/api/v1/days' + query({ from, to })),

  list: <T>(kind: RecordKind, from?: string, to?: string, limit?: number) =>
    request<RecordRow<T>[]>('GET', `/api/v1/records/${kind}` + query({ from, to, limit })),
  create: <T>(kind: RecordKind, input: SaveInput<T>) => mutated(request<RecordRow<T>>('POST', `/api/v1/records/${kind}`, input)),
  update: <T>(kind: RecordKind, id: string, input: SaveInput<T>) =>
    mutated(request<RecordRow<T>>('PUT', `/api/v1/records/${kind}/${id}`, input)),
  remove: (kind: RecordKind, id: string) => mutated(request<void>('DELETE', `/api/v1/records/${kind}/${id}`)),

  loadTypes: () => request<LoadType[]>('GET', '/api/v1/sport/types'),
  sport: () => request<SportSummary>('GET', '/api/v1/sport/summary'),
  exercises: () => request<ExerciseGroup[]>('GET', '/api/v1/sport/exercises'),

  mealVerdict: (id: string, verdict: MealVerdict) =>
    mutated(request<RecordRow<Meal>>('POST', `/api/v1/nutrition/meals/${id}/verdict`, { verdict })),
  catalog: () => request<{ nutrients: NutrientDef[]; orders: DishOrder[] }>('GET', '/api/v1/nutrition/catalog'),
  foods: (q: string, limit: number) => request<FoodHit[]>('GET', '/api/v1/nutrition/foods' + query({ q, limit })),
  overview: (from: string, to: string) => request<Overview>('GET', '/api/v1/nutrition/overview' + query({ from, to })),
  dishes: (order: string, from?: string, limit?: number) =>
    request<DishView[]>('GET', '/api/v1/nutrition/dishes' + query({ order, from, limit })),

  body: () => request<BodySummary>('GET', '/api/v1/body'),
  goals: () => request<GoalView[]>('GET', '/api/v1/goals'),
}

export const num = formatNumber

export { plural }

export const setsText = (n: number) => `${n} ${plural(n, 'подход', 'подхода', 'подходов')}`

export function clock(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function minutesBetween(a?: string, b?: string): number {
  if (!a || !b) return 0
  return Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000))
}

export function atTime(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h || 0, min || 0).toISOString()
}
