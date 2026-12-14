import { useState } from 'react'
import { Plus, Star } from 'lucide-react'
import { num, plural } from '../../wellness'
import type { DishView, NutrientDef, NutrientView, Overview } from '../../wellness'
import { Bar } from '../wellness/ui'
import { ItemsTable, macroLine, MicroList, Score, scoreTone } from './MealCard'

const GROUPS: { key: string; title: string }[] = [
  { key: 'macro', title: 'Основное' },
  { key: 'limit', title: 'Ограничивать' },
  { key: 'fat', title: 'Полезные жиры' },
  { key: 'mineral', title: 'Минералы' },
  { key: 'vitamin', title: 'Витамины' },
  { key: 'antioxidant', title: 'Антиоксиданты' },
  { key: 'other', title: 'Другое' },
]

const MODE: Record<string, string> = { lose: 'снижение жира', gain: 'набор', maintain: 'поддержание' }

const HEADLINE: { key: string; title: string }[] = [
  { key: 'kcal', title: 'Калории' },
  { key: 'protein', title: 'Белки' },
  { key: 'fat', title: 'Жиры' },
  { key: 'carbs', title: 'Углеводы' },
  { key: 'fiber', title: 'Клетчатка' },
]

const off = (status: string) => status === 'high' || status === 'low'
const fine = (v: number) => (v < 10 ? 1 : 0)
const FULLY_KNOWN = 0.95

function NutrientRow({ n }: { n: NutrientView }) {
  return (
    <div data-testid={`nutrient-${n.key}`} title={n.from.map((f) => `${f.name}: ${Math.round(f.share * 100)}%`).join('\n')}>
      <div className="mb-1 flex justify-between gap-2 text-sm">
        <span>{n.title}</span>
        <span className={`tabular-nums ${off(n.status) ? 'font-medium text-danger' : 'text-muted'}`}>
          {num(n.average, fine(n.average))}
          {n.target > 0 && ` / ${n.kind === 'max' ? 'до ' : ''}${num(n.target, fine(n.target))}`} {n.unit}
        </span>
      </div>
      {n.known < FULLY_KNOWN && <div className="mb-1 text-xs text-muted">известно для {Math.round(n.known * 100)}% еды</div>}
      {n.target > 0 && <Bar value={n.average} target={n.target} tone={off(n.status) ? 'bad' : n.status === 'ok' ? 'ok' : 'plain'} />}
    </div>
  )
}

export function Macros({ overview }: { overview: Overview }) {
  const { targets, nutrients } = overview
  return (
    <section data-testid="macros" className="card p-4">
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-5">
        {HEADLINE.map((h) => {
          const target = targets.values[h.key] ?? 0
          const value = nutrients.find((n) => n.key === h.key)?.average ?? 0
          return (
            <div key={h.key}>
              <div className="text-xs text-muted">{h.title}</div>
              <div className="text-lg font-semibold tabular-nums">
                {num(value)}
                <span className="text-xs font-normal text-muted"> / {num(target)}</span>
              </div>
              <Bar value={value} target={target} />
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        Норма: {MODE[targets.mode]}
        {targets.deficit > 0 && `, дефицит ${num(targets.deficit)} ккал`}
        {targets.deficit < 0 && `, профицит ${num(-targets.deficit)} ккал`}
        {targets.why && `. Учти: ${targets.why}`}
      </p>
    </section>
  )
}

export function NutrientGroups({ overview, title }: { overview: Overview; title: string }) {
  return (
    <section data-testid="nutrient-groups" className="card p-4">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {overview.score !== null && (
          <span className={`rounded-lg px-2 py-0.5 text-xs font-medium tabular-nums ${scoreTone(overview.score)}`}>польза {num(overview.score)}</span>
        )}
      </div>
      <div className="space-y-5">
        {GROUPS.map((g) => {
          const rows = overview.nutrients.filter((n) => n.group === g.key)
          if (rows.length === 0) return null
          return (
            <div key={g.key}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</h3>
              <div className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">
                {rows.map((n) => (
                  <NutrientRow key={n.key} n={n} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function figureOf(dish: DishView, order: string): string {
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

interface DishProps {
  dish: DishView
  order: string
  defs: NutrientDef[]
  micro: boolean
  onAdd: () => void
  onStar: () => void
}

export function DishCard({ dish, order, defs, micro, onAdd, onStar }: DishProps) {
  const [open, setOpen] = useState(false)
  const figure = figureOf(dish, order)
  return (
    <article data-testid="dish-card" className="card p-3">
      <div className="flex items-center gap-3">
        {dish.photo && <img src={dish.photo} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{dish.title}</span>
            <Score value={dish.score} />
          </div>
          <div className="text-xs text-muted">
            {figure && <b className="text-ink">{figure} · </b>}
            {macroLine(dish.total)}
            {dish.times > 0 && ` · ${dish.times} ${plural(dish.times, 'раз', 'раза', 'раз')}`}
          </div>
        </button>
        <button
          data-testid="dish-star"
          className={dish.saved ? 'text-primary' : 'text-slate-300 hover:text-primary'}
          onClick={onStar}
          aria-label={dish.saved ? 'Убрать из избранного' : 'В избранное'}
        >
          <Star size={18} fill={dish.saved ? 'currentColor' : 'none'} />
        </button>
        <button className="btn-outline px-2 py-1.5" onClick={onAdd} aria-label={`Съел: ${dish.title}`}>
          <Plus size={16} />
        </button>
      </div>
      {open && (
        <div className="mt-3">
          <ItemsTable items={dish.items} total={dish.total} grams={dish.grams} />
          {micro && <MicroList total={dish.total} defs={defs} />}
        </div>
      )}
    </article>
  )
}
