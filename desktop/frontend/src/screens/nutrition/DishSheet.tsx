import { Utensils } from 'lucide-react'
import { useNutritionCatalog } from '../../data/queries'
import { dateLabel } from '../../lib/dates'
import { num, plural } from '../../wellness'
import type { DishView } from '../../wellness'
import { Button, Disclosure, List, Row, Sheet } from '../../ui'
import { MAIN_KEYS, fine, itemAmount, macroLine, macroShort } from './nutritionText'

interface DishSheetProps {
  dish: DishView
  micro: boolean
  onEat: () => void
  onClose: () => void
}

function MicroList({ dish }: { dish: DishView }) {
  const catalog = useNutritionCatalog()
  const rest = (catalog.data?.nutrients ?? []).filter((d) => !MAIN_KEYS.includes(d.key) && (dish.total[d.key] ?? 0) > 0)
  if (rest.length === 0) return <p className="text-body text-muted">Подробный состав пока неизвестен.</p>
  return (
    <List className="-mx-4 md:mx-0">
      {rest.map((d) => (
        <Row key={d.key} dense title={d.title} value={`${num(dish.total[d.key], fine(dish.total[d.key]))} ${d.unit}`} />
      ))}
    </List>
  )
}

export function DishSheet({ dish, micro, onEat, onClose }: DishSheetProps) {
  const times = dish.times > 0 ? `${dish.times} ${plural(dish.times, 'раз', 'раза', 'раз')}` : ''
  const last = dish.last ? `последний раз ${dateLabel(dish.last.slice(0, 10))}` : ''
  return (
    <Sheet
      title={dish.title}
      size="form"
      onClose={onClose}
      testid="dish-sheet"
      footer={
        <Button variant="primary" icon={Utensils} block onClick={onEat} data-testid="dish-eat">
          Съел
        </Button>
      }
    >
      <div className="px-4 pb-4 pt-2 md:px-6">
        {dish.photo && <img src={dish.photo} alt="" className="mb-3 h-40 w-full rounded-xl object-cover" />}
        <p className="text-big font-semibold tabular-nums">{num(dish.total.kcal)} ккал</p>
        <p className="text-body text-ink2">{macroShort(dish.total)}</p>
        {(times || last) && <p className="mt-1 text-secondary text-muted">{[times, last].filter(Boolean).join(' · ')}</p>}
        <div className="-mx-4 mt-4 md:mx-0">
          <List>
            {dish.items.map((item, i) => (
              <Row
                key={`${item.name}-${i}`}
                testid="dish-item"
                title={item.name}
                secondary={`${itemAmount(item)} · ${macroShort(item.nutrients, 1)}`}
                value={`${num(item.nutrients.kcal)} ккал`}
                wrap
              />
            ))}
            <Row title="Итого" secondary={`${num(dish.grams)} г · ${macroLine(dish.total)}`} wrap />
          </List>
        </div>
        {micro && (
          <div className="mt-4">
            <Disclosure title="Витамины и минералы" testid="dish-micro">
              <MicroList dish={dish} />
            </Disclosure>
          </div>
        )}
      </div>
    </Sheet>
  )
}
