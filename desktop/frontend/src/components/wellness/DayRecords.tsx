import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Dumbbell, Plus, Scale, Utensils } from 'lucide-react'
import { todayISO } from '../../lib/dates'
import { num, wellness } from '../../wellness'
import type { DaySummary, Meal, NutrientDef, PlannedWorkout, RecordRow, Workout } from '../../wellness'
import type { FeatureSwitches } from '../../features'
import { PlannedCard, WorkoutCard } from '../sport/SportView'
import WorkoutEditor from '../sport/WorkoutEditor'
import MealCard, { macroLine } from '../nutrition/MealCard'
import MealEditor from '../nutrition/MealEditor'
import { Fail, failText } from './ui'

export function DayMarks({ day, short }: { day?: DaySummary; short?: boolean }) {
  if (!day) return null
  return (
    <>
      {day.workouts.map((w) => (
        <div
          key={w.id}
          data-testid="mark-workout"
          title={w.title}
          className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] ${w.status === 'skipped' ? 'bg-slate-100 text-muted line-through' : 'bg-success/10 text-success'}`}
        >
          <Dumbbell size={11} className="shrink-0" />
          <span className={`truncate ${short ? 'hidden sm:inline' : ''}`}>{w.title}</span>
        </div>
      ))}
      {day.planned.map((p) => (
        <div key={p.title} data-testid="mark-planned" title={`По программе: ${p.title}`} className="flex items-center gap-1 rounded-md border border-dashed border-primary/40 px-1.5 py-px text-[11px] text-primary-dark">
          <Dumbbell size={11} className="shrink-0" />
          <span className={`truncate ${short ? 'hidden sm:inline' : ''}`}>{p.title}</span>
        </div>
      ))}
      {(day.kcal > 0 || day.weight > 0) && (
        <div className="flex flex-wrap gap-x-2 px-0.5 text-[10px] tabular-nums text-muted">
          {day.kcal > 0 && (
            <span data-testid="mark-kcal">
              {num(day.kcal)}
              <span className={short ? 'hidden sm:inline' : ''}> ккал</span>
            </span>
          )}
          {day.weight > 0 && <span data-testid="mark-weight">{num(day.weight, 1)} кг</span>}
        </div>
      )}
    </>
  )
}

interface Props {
  date: string
  day?: DaySummary
  features: FeatureSwitches
  onChanged: () => void
}

type Editing = { kind: 'workout'; record?: RecordRow<Workout>; planned?: PlannedWorkout } | { kind: 'meal'; record?: RecordRow<Meal> }

export default function DayRecords({ date, day, features, onChanged }: Props) {
  const [workouts, setWorkouts] = useState<RecordRow<Workout>[]>([])
  const [meals, setMeals] = useState<RecordRow<Meal>[]>([])
  const [loaded, setLoaded] = useState(false)
  const [defs, setDefs] = useState<NutrientDef[]>([])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [error, setError] = useState<string | null>(null)
  const sport = features.on('sport.calendar')
  const food = features.on('nutrition.calendar')
  const past = date <= todayISO()

  const load = useCallback(async () => {
    try {
      const [w, m, c] = await Promise.all([
        sport ? wellness.list<Workout>('workout', date, date) : [],
        food ? wellness.list<Meal>('meal', date, date) : [],
        food ? wellness.catalog() : null,
      ])
      setWorkouts(w)
      setMeals([...m].reverse())
      setDefs(c?.nutrients ?? [])
      setLoaded(true)
      setError(null)
    } catch (e) {
      setError(failText(e))
    }
  }, [date, sport, food])

  useEffect(() => {
    void load()
  }, [load])

  const saved = () => {
    void load()
    onChanged()
  }
  const total = meals.reduce<Record<string, number>>((sum, m) => {
    for (const k of ['kcal', 'protein', 'fat', 'carbs']) sum[k] = (sum[k] ?? 0) + (m.data.total[k] ?? 0)
    return sum
  }, {})

  if (!sport && !food && !day?.weight) return null
  return (
    <div data-testid="day-records" className="space-y-3">
      <Fail text={error} />
      {sport && (
        <section className="space-y-2">
          <Title icon={<Dumbbell size={15} />} text="Спорт" onAdd={past ? () => setEditing({ kind: 'workout' }) : undefined} />
          {workouts.map((w) => (
            <WorkoutCard key={w.id} record={w} weights={features.on('sport.weights')} onEdit={() => setEditing({ kind: 'workout', record: w })} />
          ))}
          {day?.planned.map((p) => (
            <PlannedCard key={p.title} planned={p} title="По программе" onDone={past ? () => setEditing({ kind: 'workout', planned: p }) : undefined} />
          ))}
          {loaded && workouts.length === 0 && !day?.planned.length && <p className="text-sm text-muted">Тренировки не было.</p>}
        </section>
      )}
      {food && (
        <section className="space-y-2">
          <Title icon={<Utensils size={15} />} text="Питание" hint={meals.length > 0 ? macroLine(total) : undefined} onAdd={past ? () => setEditing({ kind: 'meal' }) : undefined} />
          {meals.map((m) => (
            <MealCard key={m.id} record={m} defs={defs} micro={features.on('nutrition.micro')} onEdit={() => setEditing({ kind: 'meal', record: m })} />
          ))}
          {loaded && meals.length === 0 && <p className="text-sm text-muted">Еда не записана.</p>}
        </section>
      )}
      {!!day?.weight && (
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <Scale size={15} /> Вес {num(day.weight, 1)} кг{day.fat > 0 && `, жир ${num(day.fat, 1)}%`}
        </p>
      )}
      {editing?.kind === 'workout' && (
        <WorkoutEditor date={date} record={editing.record} planned={editing.planned} weights={features.on('sport.weights')} onClose={() => setEditing(null)} onSaved={saved} />
      )}
      {editing?.kind === 'meal' && <MealEditor date={date} record={editing.record} onClose={() => setEditing(null)} onSaved={saved} />}
    </div>
  )
}

function Title({ icon, text, hint, onAdd }: { icon: ReactNode; text: string; hint?: string; onAdd?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-primary">{icon}</span>
      <h3 className="text-sm font-semibold">{text}</h3>
      {hint && <span className="text-xs tabular-nums text-muted">{hint}</span>}
      {onAdd && (
        <button className="btn-ghost ml-auto px-2 py-1" onClick={onAdd} aria-label={`Добавить: ${text}`}>
          <Plus size={16} />
        </button>
      )}
    </div>
  )
}
