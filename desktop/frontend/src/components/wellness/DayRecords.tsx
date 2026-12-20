import { useState } from 'react'
import { Dumbbell, Plus, Scale, Utensils } from 'lucide-react'
import { useMealsOn, useWorkoutsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { clock, num, setsText } from '../../wellness'
import type { DaySummary, Meal, PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { Button, List, Row, Section } from '../../ui'
import MealEditor from '../../screens/nutrition/editor/MealEditor'
import { macroLine } from '../../screens/nutrition/nutritionText'
import WorkoutEditor from '../../screens/sport/editor/WorkoutEditor'

interface DayRecordsProps {
  date: string
  today: string
  day?: DaySummary
  features: FeatureSwitches
}

type Editing =
  | { kind: 'workout'; record?: RecordRow<Workout>; planned?: PlannedWorkout }
  | { kind: 'meal'; record?: RecordRow<Meal> }

const WORKOUT_STATUS: Record<Workout['status'], string> = {
  confirmed: 'Записана',
  measured: 'С браслета, без упражнений',
  skipped: 'Пропущена',
}

const plannedSets = (p: PlannedWorkout) => p.groups.reduce((n, g) => n + g.sets, 0)

function workoutLine(w: Workout): string {
  const sets = w.groups.reduce((n, g) => n + (g.skipped ? 0 : g.sets), 0)
  return [WORKOUT_STATUS[w.status], sets > 0 ? setsText(sets) : ''].filter(Boolean).join(' · ')
}

function totalKcal(meals: RecordRow<Meal>[]): number {
  return meals.reduce((sum, meal) => sum + (meal.data.total.kcal ?? 0), 0)
}

export default function DayRecords({ date, today, day, features }: DayRecordsProps) {
  const sport = features.on('sport.calendar')
  const food = features.on('nutrition.calendar')
  const workouts = useWorkoutsOn(date, sport)
  const meals = useMealsOn(date, food)
  const [editing, setEditing] = useState<Editing | null>(null)
  const canWrite = date <= today
  const close = () => setEditing(null)
  const mealList = [...(meals.data ?? [])].reverse()
  const planned = day?.planned ?? []

  if (!sport && !food && !day?.weight) return null
  return (
    <div data-testid="day-records">
      {sport && workouts.data && (
        <Section
          title="Спорт"
          action={
            canWrite ? (
              <Button variant="text" icon={Plus} onClick={() => setEditing({ kind: 'workout' })} data-testid="day-add-workout">
                Добавить
              </Button>
            ) : undefined
          }
        >
          {workouts.data.length + planned.length === 0 ? (
            <p className="px-4 pb-2 text-body text-muted md:px-0">Тренировки не было.</p>
          ) : (
            <List>
              {workouts.data.map((w) => (
                <Row
                  key={w.id}
                  testid="workout-card"
                  leading={<Dumbbell size={20} aria-hidden />}
                  title={w.data.title}
                  secondary={workoutLine(w.data)}
                  onPress={() => setEditing({ kind: 'workout', record: w })}
                  chevron
                />
              ))}
              {planned.map((p) => (
                <Row
                  key={p.title}
                  testid="planned-card"
                  leading={<Dumbbell size={20} aria-hidden />}
                  title={`По программе: ${p.title}`}
                  secondary={setsText(plannedSets(p))}
                  trailing={
                    canWrite ? (
                      <Button variant="text" className="mr-2 shrink-0" onClick={() => setEditing({ kind: 'workout', planned: p })} data-testid="planned-done">
                        Записать
                      </Button>
                    ) : undefined
                  }
                />
              ))}
            </List>
          )}
        </Section>
      )}
      {food && meals.data && (
        <Section
          title={mealList.length > 0 ? `Питание · ${num(totalKcal(mealList))} ккал` : 'Питание'}
          action={
            canWrite ? (
              <Button variant="text" icon={Plus} onClick={() => setEditing({ kind: 'meal' })} data-testid="day-add-meal">
                Добавить
              </Button>
            ) : undefined
          }
        >
          {mealList.length === 0 ? (
            <p className="px-4 pb-2 text-body text-muted md:px-0">Еда не записана.</p>
          ) : (
            <List>
              {mealList.map((m) => (
                <Row
                  key={m.id}
                  testid="meal-card"
                  leading={<Utensils size={20} aria-hidden />}
                  title={m.data.title}
                  secondary={[m.at ? clock(m.at) : '', macroLine(m.data.total)].filter(Boolean).join(' · ')}
                  onPress={() => setEditing({ kind: 'meal', record: m })}
                  chevron
                />
              ))}
            </List>
          )}
        </Section>
      )}
      {!!day?.weight && (
        <Section>
          <List>
            <Row leading={<Scale size={20} aria-hidden />} title={`Вес ${num(day.weight, 1)} кг`} secondary={day.fat > 0 ? `Жир ${num(day.fat, 1)}%` : undefined} />
          </List>
        </Section>
      )}
      {editing?.kind === 'workout' && (
        <WorkoutEditor date={date} record={editing.record} planned={editing.planned} weights={features.on('sport.weights')} onClose={close} onSaved={close} />
      )}
      {editing?.kind === 'meal' && <MealEditor date={date} record={editing.record} onClose={close} onSaved={close} />}
    </div>
  )
}
