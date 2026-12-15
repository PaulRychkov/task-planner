import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { addDays, humanDate, todayISO, weekdayOf } from '../../lib/dates'
import { num, plural, wellness } from '../../wellness'
import type { DishOrder, DishView, Meal, NutrientDef, Overview, RecordRow } from '../../wellness'
import type { FeatureSwitches } from '../../features'
import { Chip, Empty, Fail, failText, Tabs } from '../wellness/ui'
import MealCard from './MealCard'
import MealEditor from './MealEditor'
import { DishCard, Macros, NutrientGroups } from './NutritionParts'

type Tab = 'day' | 'overview' | 'dishes' | 'history'

const PERIODS = [
  { days: 7, title: '7 дней' },
  { days: 14, title: '14 дней' },
  { days: 30, title: '30 дней' },
  { days: 90, title: '90 дней' },
]

const DISHES_SHOWN = 60

function CaloriesByDay({ overview, onPick }: { overview: Overview; onPick: (date: string) => void }) {
  const top = Math.max(overview.targets.values.kcal ?? 1, ...overview.days.map((d) => d.total.kcal ?? 0))
  return (
    <section className="card p-4">
      <h2 className="mb-3 text-sm font-semibold">Калории по дням</h2>
      <div className="flex h-32 items-end gap-1">
        {overview.days.map((d) => (
          <button
            key={d.date}
            className="group flex h-full min-w-0 max-w-16 flex-1 flex-col justify-end"
            title={`${humanDate(d.date)}: ${num(d.total.kcal)} ккал, белка ${num(d.total.protein)} г${d.partial ? ', записан не полностью' : ''}`}
            onClick={() => onPick(d.date)}
          >
            <span
              className={`w-full rounded-t-md ${d.partial ? 'bg-slate-200' : 'bg-primary group-hover:bg-primary-dark'}`}
              style={{ height: `${Math.max(2, ((d.total.kcal ?? 0) / top) * 100)}%` }}
            />
          </button>
        ))}
      </div>
    </section>
  )
}

function Findings({ overview }: { overview: Overview }) {
  if (overview.findings.length === 0) return null
  return (
    <section data-testid="findings" className="card p-4">
      <h2 className="mb-2 text-sm font-semibold">На что обратить внимание</h2>
      <ul className="space-y-1.5 text-sm">
        {overview.findings.map((f) => (
          <li key={f.key} className="flex gap-2">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${f.status === 'bit_low' ? 'bg-primary' : 'bg-danger'}`} />
            {f.text}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function NutritionView({ features }: { features: FeatureSwitches }) {
  const [tab, setTab] = useState<Tab>('day')
  const [date, setDate] = useState(todayISO())
  const [period, setPeriod] = useState(14)
  const [order, setOrder] = useState('frequent')
  const [orders, setOrders] = useState<DishOrder[]>([])
  const [defs, setDefs] = useState<NutrientDef[]>([])
  const [meals, setMeals] = useState<RecordRow<Meal>[]>([])
  const [day, setDay] = useState<Overview | null>(null)
  const [overview, setOverview] = useState<Overview | null>(null)
  const [dishes, setDishes] = useState<DishView[]>([])
  const [loaded, setLoaded] = useState('')
  const turn = useRef(0)
  const [editing, setEditing] = useState<{ record?: RecordRow<Meal>; preset?: DishView } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const micro = features.on('nutrition.micro')
  const today = todayISO()

  useEffect(() => {
    wellness
      .catalog()
      .then((c) => {
        setDefs(c.nutrients)
        setOrders(c.orders)
      })
      .catch((e) => setError(failText(e)))
  }, [])

  const page = tab === 'day' ? `day ${date}` : tab
  const ready = loaded === page

  const load = useCallback(async () => {
    const mine = ++turn.current
    const show = (apply: () => void) => {
      if (mine === turn.current) apply()
    }
    try {
      if (tab === 'day') {
        const [m, o] = await Promise.all([wellness.list<Meal>('meal', date, date), wellness.overview(date, date)])
        show(() => {
          setMeals(m)
          setDay(o)
        })
      } else if (tab === 'overview') {
        const o = await wellness.overview(addDays(today, 1 - period), today)
        show(() => setOverview(o))
      } else if (tab === 'dishes') {
        const list = await wellness.dishes(order, undefined, DISHES_SHOWN)
        show(() => setDishes(list))
      } else {
        const list = await wellness.list<Meal>('meal')
        show(() => setMeals(list))
      }
      show(() => {
        setLoaded(page)
        setError(null)
      })
    } catch (e) {
      show(() => setError(failText(e)))
    }
  }, [tab, date, period, order, today, page])

  useEffect(() => {
    void load()
  }, [load])

  const tabs = [
    { key: 'day' as const, title: 'День', show: true },
    { key: 'overview' as const, title: 'Рацион', show: features.on('nutrition.overview') },
    { key: 'dishes' as const, title: 'Блюда', show: features.on('nutrition.dishes') },
    { key: 'history' as const, title: 'История', show: true },
  ].filter((t) => t.show)

  const byDate = useMemo(() => {
    const map = new Map<string, RecordRow<Meal>[]>()
    for (const m of meals) map.set(m.date ?? '', [...(map.get(m.date ?? '') ?? []), m])
    return [...map.entries()]
  }, [meals])

  const star = async (d: DishView) => {
    try {
      if (d.saved) await wellness.remove('dish', d.saved)
      else await wellness.create('dish', { data: { title: d.title, items: d.items, photo: d.photo, total: {}, grams: 0 } })
      await load()
    } catch (e) {
      setError(failText(e))
    }
  }
  const openDay = (d: string) => {
    setDate(d)
    setTab('day')
  }
  const card = (m: RecordRow<Meal>) => <MealCard key={m.id} record={m} defs={defs} micro={micro} onEdit={() => setEditing({ record: m })} />

  return (
    <div data-testid="nutrition-view" className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Питание</h1>
        <Tabs value={tab} options={tabs} onChange={setTab} />
        <button data-testid="meal-add" className="btn-primary ml-auto" onClick={() => setEditing({})}>
          <Plus size={16} /> Еда
        </button>
      </div>
      <Fail text={error} />

      {tab === 'day' && (
        <>
          <div className="flex items-center gap-2">
            <button className="btn-ghost px-2" onClick={() => setDate(addDays(date, -1))} aria-label="Предыдущий день">
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm font-medium">{date === today ? 'Сегодня' : `${weekdayOf(date)}, ${humanDate(date)}`}</span>
            <button className="btn-ghost px-2" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} aria-label="Следующий день">
              <ChevronRight size={18} />
            </button>
          </div>
          {ready && day && <Macros overview={day} />}
          {ready && meals.length === 0 && <Empty>За этот день ничего не записано.</Empty>}
          {ready && [...meals].reverse().map(card)}
          {ready && micro && day && meals.length > 0 && <NutrientGroups overview={day} title="Состав за день" />}
        </>
      )}

      {tab === 'overview' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {PERIODS.map((p) => (
              <Chip key={p.days} on={period === p.days} onClick={() => setPeriod(p.days)}>
                {p.title}
              </Chip>
            ))}
          </div>
          {overview && overview.logged_days === 0 && <Empty>Оценка появится, когда будет записан хотя бы один день.</Empty>}
          {overview && overview.logged_days > 0 && (
            <>
              <p className="text-sm text-muted">
                В среднем за {overview.logged_days} {plural(overview.logged_days, 'день', 'дня', 'дней')}. Сегодняшний день и дни, где записано меньше половины нормы калорий, не считаются, если есть полные.
              </p>
              <Macros overview={overview} />
              <Findings overview={overview} />
              <CaloriesByDay overview={overview} onPick={openDay} />
              {micro && <NutrientGroups overview={overview} title="Состав рациона" />}
            </>
          )}
        </>
      )}

      {tab === 'dishes' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {orders.map((o) => (
              <Chip key={o.key} on={order === o.key} testid={`order-${o.key}`} onClick={() => setOrder(o.key)}>
                {o.title}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-muted">{orders.find((o) => o.key === order)?.about}</p>
          {ready && dishes.length === 0 && <Empty>Блюда появятся из записанной еды.</Empty>}
          {dishes.map((d) => (
            <DishCard key={d.title} dish={d} order={order} defs={defs} micro={micro} onAdd={() => setEditing({ preset: d })} onStar={() => void star(d)} />
          ))}
        </>
      )}

      {tab === 'history' && (
        <>
          {ready && byDate.length === 0 && <Empty>История пуста.</Empty>}
          {ready && byDate.map(([d, list]) => (
            <section key={d} className="space-y-2">
              <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {d && `${weekdayOf(d)}, ${humanDate(d)}`}
                <span className="font-normal text-muted">{num(list.reduce((n, m) => n + (m.data.total.kcal ?? 0), 0))} ккал</span>
              </h2>
              {list.map(card)}
            </section>
          ))}
        </>
      )}

      {editing && (
        <MealEditor
          date={tab === 'day' ? date : today}
          record={editing.record}
          preset={editing.preset}
          onClose={() => setEditing(null)}
          onSaved={() => void load()}
        />
      )}
    </div>
  )
}
