import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { num, wellness } from '../../wellness'
import type { FoodHit, FoodItem } from '../../wellness'
import { failText } from '../wellness/ui'

const PAUSE_MS = 200
const SHOWN = 8
const DEFAULT_GRAMS = 100

function toItem(food: FoodHit): FoodItem {
  const grams = food.portions?.[0]?.grams ?? DEFAULT_GRAMS
  const nutrients = Object.fromEntries(Object.entries(food.per_100).map(([key, v]) => [key, Math.round(v * grams * 10) / 1000]))
  return { name: food.name, grams, food_id: food.id, basis: 'table', nutrients }
}

interface Props {
  onPick: (item: FoodItem) => void
  onFail: (text: string | null) => void
}

export default function FoodSearch({ onPick, onFail }: Props) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<FoodHit[]>([])

  useEffect(() => {
    const query = text.trim()
    if (query.length < 2) {
      setFound([])
      return
    }
    let live = true
    const timer = setTimeout(() => {
      wellness
        .foods(query, SHOWN)
        .then((list) => live && setFound(list))
        .catch((e) => onFail(failText(e)))
    }, PAUSE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [text, onFail])

  const pick = (food: FoodHit) => {
    onPick(toItem(food))
    setText('')
  }
  return (
    <div>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          data-testid="food-search"
          className="input pl-9"
          placeholder="Найти продукт: гречка, куриная грудка, банан"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {found.length > 0 && (
        <div className="mt-1.5 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {found.map((food) => (
            <button
              key={food.id}
              type="button"
              data-testid="food-hit"
              className="flex w-full items-baseline gap-3 px-3 py-2 text-left hover:bg-slate-50"
              onClick={() => pick(food)}
            >
              <span className="min-w-0 flex-1 truncate text-sm">{food.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {num(food.per_100.kcal)} ккал · Б {num(food.per_100.protein)} · Ж {num(food.per_100.fat)} · У {num(food.per_100.carbs)} в 100 г
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
