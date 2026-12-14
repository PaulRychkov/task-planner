import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { atTime, clock, num, wellness } from '../../wellness'
import type { DishView, FoodItem, Meal, RecordRow } from '../../wellness'
import { Chip, Fail, failText, Modal, NumberInput, Stepper } from '../wellness/ui'
import FoodSearch from './FoodSearch'
import { MEAL_KINDS } from './MealCard'

const FIELDS: { key: string; title: string }[] = [
  { key: 'kcal', title: 'ккал' },
  { key: 'protein', title: 'белки' },
  { key: 'fat', title: 'жиры' },
  { key: 'carbs', title: 'углеводы' },
  { key: 'fiber', title: 'клетчатка' },
  { key: 'salt', title: 'соль' },
]

function kindByClock(): Meal['kind'] {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  return h < 22 ? 'dinner' : 'snack'
}

function scale(item: FoodItem, grams: number): FoodItem {
  if (item.grams <= 0) return { ...item, grams }
  const k = grams / item.grams
  return { ...item, grams, nutrients: Object.fromEntries(Object.entries(item.nutrients).map(([key, v]) => [key, Math.round(v * k * 100) / 100])) }
}

function ItemFields({ item, onChange, onRemove }: { item: FoodItem; onChange: (next: FoodItem) => void; onRemove: () => void }) {
  const setNutrient = (key: string, v: number | undefined) => {
    const nutrients = { ...item.nutrients }
    if (v === undefined) delete nutrients[key]
    else nutrients[key] = v
    onChange({ ...item, nutrients })
  }
  return (
    <div data-testid="meal-item" className="rounded-xl bg-slate-50 p-2.5">
      <div className="flex items-center gap-2">
        <input className="input" placeholder="Продукт" value={item.name} onChange={(e) => onChange({ ...item, name: e.target.value })} />
        <Stepper value={item.grams} step={10} max={5000} suffix="г" onChange={(g) => onChange(scale(item, g))} />
        <button type="button" className="text-muted hover:text-danger" onClick={onRemove} aria-label="Убрать продукт">
          <Trash2 size={16} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {FIELDS.map((f) => (
          <label key={f.key}>
            <span className="block text-[11px] text-muted">{f.title}</span>
            <NumberInput className="input px-2 py-1 tabular-nums" value={item.nutrients[f.key]} onChange={(v) => setNutrient(f.key, v)} />
          </label>
        ))}
      </div>
    </div>
  )
}

interface Props {
  date: string
  record?: RecordRow<Meal>
  preset?: DishView
  onClose: () => void
  onSaved: () => void
}

export default function MealEditor({ date, record, preset, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(record?.data.title ?? preset?.title ?? '')
  const [kind, setKind] = useState<Meal['kind']>(record?.data.kind ?? kindByClock())
  const [day, setDay] = useState(record?.date ?? date)
  const [time, setTime] = useState(record?.at ? clock(record.at) : clock(new Date().toISOString()))
  const [items, setItems] = useState<FoodItem[]>(record?.data.items ?? preset?.items ?? [])
  const [photo, setPhoto] = useState(record?.data.photo ?? preset?.photo)
  const [dishes, setDishes] = useState<DishView[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (record || preset) return
    wellness
      .dishes('frequent', undefined, 24)
      .then(setDishes)
      .catch((e) => setError(failText(e)))
  }, [record, preset])

  const pick = (d: DishView) => {
    setTitle(items.length === 0 ? d.title : `${title}, ${d.title}`)
    setItems([...items, ...d.items])
    if (!photo) setPhoto(d.photo)
  }
  const add = useCallback((item: FoodItem) => setItems((now) => [...now, item]), [])
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
    }
  }
  const save = () =>
    run(() => {
      const data: Meal = { title, kind, items, photo, total: {}, grams: 0, score: null, source: record?.data.source ?? 'app', note: record?.data.note }
      const input = { date: day, at: atTime(day, time), data }
      return record ? wellness.update('meal', record.id, input) : wellness.create('meal', input)
    })

  return (
    <Modal
      title={record ? 'Приём пищи' : 'Добавить еду'}
      onClose={onClose}
      footer={
        <>
          <button data-testid="meal-save" className="btn-primary" disabled={items.length === 0} onClick={() => void save()}>
            Сохранить
          </button>
          <button className="btn-ghost" onClick={onClose}>
            Отмена
          </button>
          {record && (
            <button className="btn ml-auto text-danger hover:bg-danger/10" onClick={() => void run(() => wellness.remove('meal', record.id))}>
              <Trash2 size={16} /> Удалить
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        {dishes.length > 0 && (
          <div>
            <div className="label">Из того, что уже ел</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {dishes.map((d) => (
                <button
                  key={d.title}
                  type="button"
                  data-testid="dish-pick"
                  className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 text-left hover:border-primary"
                  onClick={() => pick(d)}
                >
                  {d.photo && <img src={d.photo} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />}
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{d.title}</span>
                    <span className="block text-xs tabular-nums text-muted">{num(d.total.kcal)} ккал</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {MEAL_KINDS.map((k) => (
            <Chip key={k.key} on={kind === k.key} onClick={() => setKind(k.key)}>
              {k.title}
            </Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">День</span>
            <input type="date" className="input" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </label>
          <label>
            <span className="label">Время</span>
            <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="label">Блюдо</span>
          <input className="input" placeholder="Название по первым продуктам" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="space-y-2">
          {items.map((it, i) => (
            <ItemFields
              key={i}
              item={it}
              onChange={(next) => setItems(items.map((x, j) => (j === i ? next : x)))}
              onRemove={() => setItems(items.filter((_, j) => j !== i))}
            />
          ))}
          <FoodSearch onPick={add} onFail={setError} />
          <button type="button" data-testid="meal-item-add" className="btn-outline" onClick={() => add({ name: '', grams: 100, nutrients: {} })}>
            <Plus size={16} /> Продукт вручную
          </button>
        </div>
        <p className="text-xs text-muted">Быстрее всего прислать фото или написать словами в чат бота: он сам разберёт продукты, граммы и состав.</p>
      </div>
    </Modal>
  )
}
