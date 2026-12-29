import { useState } from 'react'
import { Plus, Scale, Utensils } from 'lucide-react'
import { useMealsOn, useWorkoutsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { clock, num, setsText } from '../../wellness'
import type { DaySummary, Meal, PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { Button, List, Row, Section, cn } from '../../ui'
import MealEditor from '../../screens/nutrition/editor/MealEditor'
import { macroLine } from '../../screens/nutrition/nutritionText'
import WorkoutEditor from '../../screens/sport/editor/WorkoutEditor'
import { dayName } from '../../screens/sport/sportData'
import { WorkoutRow } from '../../screens/sport/WorkoutRow'
import { Pill, PillRow } from './blocks'

interface DayRecordsProps {
  date: string
  today: string
  day?: DaySummary
  features: FeatureSwitches
}

type Editing =
  | { kind: 'workout'; record?: RecordRow<Workout>; planned?: PlannedWorkout }
  | { kind: 'meal'; record?: RecordRow<Meal> }

const plannedSets = (p: PlannedWorkout) => p.groups.reduce((n, g) => n + g.sets, 0)

function PlannedCard({ planned, canWrite, onRecord }: { planned: PlannedWorkout; canWrite: boolean; onRecord: () => void }) {
  const name = dayName(planned.title, planned.groups)
  return (
    <div data-testid="planned-card" className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none p-4 md:rounded-xl">
      <p className="text-secondary text-muted">По программе · {setsText(plannedSets(planned))}</p>
      <h3 className="mt-0.5 break-words text-section font-semibold">{name.label}</h3>
      {name.text && <p className="mt-0.5 break-words text-secondary text-ink2">{name.text}</p>}
      <PillRow className="mt-2">
        {planned.groups.map((g) => (
          <Pill key={g.name}>
            {g.name}
            <span className="ml-2 font-semibold tabular-nums">{g.sets}</span>
          </Pill>
        ))}
      </PillRow>
      {canWrite && (
        <Button variant="tonal" icon={Plus} block className="mt-3" onClick={onRecord} data-testid="planned-done">
          Записать
        </Button>
      )}
    </div>
  )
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
            <p className="pb-2 text-body text-muted">Тренировки не было.</p>
          ) : (
            <>
              {workouts.data.length > 0 && (
                <List>
                  {workouts.data.map((w) => (
                    <WorkoutRow key={w.id} record={w} showDate={false} weights={features.on('sport.weights')} onOpen={(record) => setEditing({ kind: 'workout', record })} />
                  ))}
                </List>
              )}
              {planned.length > 0 && (
                <div className={cn('space-y-3', workouts.data.length > 0 && 'mt-3')}>
                  {planned.map((p) => (
                    <PlannedCard key={p.title} planned={p} canWrite={canWrite} onRecord={() => setEditing({ kind: 'workout', planned: p })} />
                  ))}
                </div>
              )}
            </>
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
            <p className="pb-2 text-body text-muted">Еда не записана.</p>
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
