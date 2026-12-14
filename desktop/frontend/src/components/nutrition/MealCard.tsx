import { useState } from 'react'
import { ChevronDown, ChevronRight, Pencil } from 'lucide-react'
import { clock, num } from '../../wellness'
import type { FoodItem, Meal, NutrientDef, Nutrients, RecordRow } from '../../wellness'

export const MEAL_KINDS: { key: Meal['kind']; title: string }[] = [
  { key: 'breakfast', title: 'Завтрак' },
  { key: 'lunch', title: 'Обед' },
  { key: 'dinner', title: 'Ужин' },
  { key: 'snack', title: 'Перекус' },
]

const MAIN = ['kcal', 'protein', 'fat', 'carbs', 'fiber'] as const
const HEAD: Record<(typeof MAIN)[number], string> = { kcal: 'ккал', protein: 'Б', fat: 'Ж', carbs: 'У', fiber: 'Кл.' }

const digits = (key: string) => (key === 'kcal' ? 0 : 1)

export function scoreTone(score: number | null): string {
  if (score === null) return 'bg-slate-100 text-muted'
  if (score >= 30) return 'bg-success/10 text-success'
  if (score >= 5) return 'bg-primary/10 text-primary-dark'
  return 'bg-danger/10 text-danger'
}

export function Score({ value }: { value: number | null }) {
  if (value === null) return null
  return (
    <span
      className={`rounded-lg px-2 py-0.5 text-xs font-medium tabular-nums ${scoreTone(value)}`}
      title="Плотность пользы на калорию: белок, клетчатка, витамины и минералы минус соль, сахар и насыщенные жиры"
    >
      польза {num(value)}
    </span>
  )
}

export function ItemsTable({ items, total, grams }: { items: FoodItem[]; total: Nutrients; grams: number }) {
  return (
    <div className="overflow-x-auto">
      <table data-testid="meal-table" className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-muted">
            <th className="py-1.5 pr-2 text-left font-medium">Продукт</th>
            <th className="px-2 text-right font-medium">г</th>
            {MAIN.map((k) => (
              <th key={k} className="px-2 text-right font-medium">
                {HEAD[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((it, i) => (
            <tr key={i}>
              <td className="py-1.5 pr-2">{it.name}</td>
              <td className="px-2 text-right tabular-nums text-muted">{num(it.grams)}</td>
              {MAIN.map((k) => (
                <td key={k} className="px-2 text-right tabular-nums">
                  {num(it.nutrients[k], digits(k))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-slate-200 font-semibold">
            <td className="py-1.5 pr-2">Итого</td>
            <td className="px-2 text-right tabular-nums">{num(grams)}</td>
            {MAIN.map((k) => (
              <td key={k} className="px-2 text-right tabular-nums">
                {num(total[k], digits(k))}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

export function MicroList({ total, defs }: { total: Nutrients; defs: NutrientDef[] }) {
  const rest = defs.filter((d) => !(MAIN as readonly string[]).includes(d.key) && (total[d.key] ?? 0) > 0)
  if (rest.length === 0) return null
  return (
    <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
      {rest.map((d) => (
        <div key={d.key} className="flex justify-between gap-2">
          <span className="truncate text-muted">{d.title}</span>
          <span className="shrink-0 tabular-nums">
            {num(total[d.key], 1)} {d.unit}
          </span>
        </div>
      ))}
    </div>
  )
}

export function macroLine(total: Nutrients): string {
  return `${num(total.kcal)} ккал · Б ${num(total.protein)} · Ж ${num(total.fat)} · У ${num(total.carbs)}`
}

interface Props {
  record: RecordRow<Meal>
  defs: NutrientDef[]
  micro: boolean
  onEdit?: () => void
}

export default function MealCard({ record, defs, micro, onEdit }: Props) {
  const [open, setOpen] = useState(false)
  const m = record.data
  const kind = MEAL_KINDS.find((k) => k.key === m.kind)?.title
  return (
    <article data-testid="meal-card" className="card p-3 md:p-4">
      <div className="flex items-center gap-3">
        {m.photo && <img src={m.photo} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{m.title}</span>
            <Score value={m.score} />
          </div>
          <div className="text-xs text-muted">{[record.at ? clock(record.at) : '', kind, macroLine(m.total)].filter(Boolean).join(' · ')}</div>
        </button>
        {onEdit && (
          <button className="btn-ghost px-2 py-1" onClick={onEdit} aria-label="Изменить">
            <Pencil size={16} />
          </button>
        )}
        <button className="text-muted" onClick={() => setOpen(!open)} aria-label="Разбор">
          {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </button>
      </div>
      {open && (
        <div className="mt-3">
          <ItemsTable items={m.items} total={m.total} grams={m.grams} />
          {micro && <MicroList total={m.total} defs={defs} />}
          {m.note && <p className="mt-2 text-xs text-muted">{m.note}</p>}
        </div>
      )}
    </article>
  )
}
