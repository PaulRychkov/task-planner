import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useDayOverview, useMealsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, relativeDay, todayISO } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { Await, Button, IconButton } from '../../ui'
import type { DishView, FoodItem, Meal, RecordRow } from '../../wellness'
import { CompositionPage } from './CompositionPage'
import { DayBlock } from './DayBlock'
import { DietPage } from './DietPage'
import { DishesPage } from './DishesPage'
import { FoodTablePage } from './FoodTablePage'
import { HistoryPage } from './HistoryPage'
import { MealPage } from './MealPage'
import { NutritionLinks, type NutritionPageName } from './NutritionLinks'
import MealEditor from './editor/MealEditor'

interface Editing {
  date: string
  record?: RecordRow<Meal>
  preset?: DishView
  seed?: FoodItem
}

const noop = (): void => undefined

function DayPicker({ date, today, onChange }: { date: string; today: string; onChange: (date: string) => void }) {
  return (
    <div className="mb-4 flex items-center justify-between px-2 md:justify-start md:gap-2 md:px-0">
      <IconButton icon={ChevronLeft} label="Предыдущий день" onClick={() => onChange(addDays(date, -1))} data-testid="day-prev" />
      <span data-testid="day-label" className="min-w-0 truncate text-body font-medium">
        {relativeDay(date, today)}
      </span>
      <IconButton icon={ChevronRight} label="Следующий день" disabled={date >= today} onClick={() => onChange(addDays(date, 1))} data-testid="day-next" />
    </div>
  )
}

export default function NutritionScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const [date, setDate] = useState(todayISO)
  const [page, setPage] = useState<NutritionPageName | null>(null)
  const [meal, setMeal] = useState<RecordRow<Meal> | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const meals = useMealsOn(date)
  const overview = useDayOverview(date)
  const micro = features.on('nutrition.micro')

  const add = () => setEditing({ date })
  const openDay = (day: string) => {
    setDate(day)
    setPage(null)
  }

  return (
    <Screen
      testid="nutrition-view"
      title="Питание"
      width="wide"
      actions={
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={add} data-testid="meal-add">
          Добавить еду
        </Button>
      }
    >
      <Columns
        side={
          <NutritionLinks
            diet={features.on('nutrition.overview')}
            dishes={features.on('nutrition.dishes')}
            composition={micro && (meals.data?.length ?? 0) > 0}
            onOpen={setPage}
          />
        }
      >
        <DayPicker date={date} today={today} onChange={setDate} />
        <Await resource={meals} rows={5}>
          {(list) => <DayBlock meals={list} overview={overview.data} onAdd={add} onOpen={setMeal} />}
        </Await>
      </Columns>
      {page === 'diet' && <DietPage today={today} micro={micro} onOpenDay={openDay} onClose={() => setPage(null)} />}
      {page === 'dishes' && <DishesPage micro={micro} onEat={(preset) => setEditing({ date: today, preset })} onClose={() => setPage(null)} />}
      {page === 'history' && <HistoryPage today={today} onOpen={setMeal} onClose={() => setPage(null)} />}
      {page === 'food' && <FoodTablePage onPick={(seed) => setEditing({ date: today, seed })} onClose={() => setPage(null)} />}
      {page === 'composition' && <CompositionPage date={date} today={today} onClose={() => setPage(null)} />}
      {meal && <MealPage record={meal} micro={micro} onEdit={(record) => setEditing({ date: record.date ?? date, record })} onClose={() => setMeal(null)} />}
      {editing && (
        <MealEditor
          date={editing.date}
          record={editing.record}
          preset={editing.preset}
          seed={editing.seed}
          onClose={() => setEditing(null)}
          onSaved={noop}
        />
      )}
    </Screen>
  )
}
