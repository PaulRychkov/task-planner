import { useState } from 'react'
import { Dumbbell, Flame, Scale } from 'lucide-react'
import { useBody, useDayOverview, useSportSummary, useWorkoutsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { relativeDay } from '../../lib/dates'
import { navigate } from '../../nav/router'
import { Button, List, Row } from '../../ui'
import { num } from '../../wellness'
import MeasureSheet from '../goals/MeasureSheet'
import MealEditor from '../nutrition/editor/MealEditor'
import WorkoutEditor from '../sport/editor/WorkoutEditor'

interface HealthRowsProps {
  features: FeatureSwitches
  today: string
}

function WorkoutRow({ today, weights }: { today: string; weights: boolean }) {
  const summary = useSportSummary()
  const done = useWorkoutsOn(today)
  const [writing, setWriting] = useState(false)
  const next = summary.data?.next ?? null
  const finished = done.data?.find((w) => w.data.status !== 'skipped')
  if (!summary.data || !done.data) return null
  if (finished) {
    return <Row testid="today-workout" leading={<Dumbbell size={20} aria-hidden />} title={finished.data.title} secondary="Тренировка записана" onPress={() => navigate('sport')} chevron />
  }
  if (!next) return null
  const isToday = next.date === today
  return (
    <>
      <Row
        testid="today-workout"
        wrap
        leading={<Dumbbell size={20} aria-hidden />}
        title={next.title}
        secondary={isToday ? 'Тренировка по программе сегодня' : `Следующая тренировка: ${relativeDay(next.date, today).toLowerCase()}`}
        onPress={isToday ? undefined : () => navigate('sport')}
        chevron={!isToday}
        trailing={
          isToday ? (
            <Button variant="text" className="mr-2 shrink-0" onClick={() => setWriting(true)} data-testid="today-workout-record">
              Записать
            </Button>
          ) : undefined
        }
      />
      {writing && (
        <WorkoutEditor date={today} planned={next} weights={weights} onClose={() => setWriting(false)} onSaved={() => setWriting(false)} />
      )}
    </>
  )
}

function CaloriesRow({ today }: { today: string }) {
  const overview = useDayOverview(today)
  const [adding, setAdding] = useState(false)
  const data = overview.data
  const target = data?.targets.values.kcal
  if (!data || !target) return null
  const eaten = data.days[0]?.total.kcal ?? 0
  const left = Math.round(target - eaten)
  const title = eaten === 0 ? 'Питание не записано' : left >= 0 ? `Осталось ${num(left)}\u00a0ккал` : `Выше нормы на ${num(-left)}\u00a0ккал`
  const secondary = eaten === 0 ? `Норма на день ${num(target)}\u00a0ккал` : `Съедено ${num(eaten)} из ${num(target)}\u00a0ккал`
  return (
    <>
      <Row
        testid="today-calories"
        wrap
        leading={<Flame size={20} aria-hidden />}
        title={title}
        secondary={secondary}
        onPress={() => navigate('nutrition')}
        trailing={
          <Button variant="text" className="mr-2 shrink-0" onClick={() => setAdding(true)} data-testid="today-meal-add">
            Добавить
          </Button>
        }
      />
      {adding && <MealEditor date={today} onClose={() => setAdding(false)} onSaved={() => setAdding(false)} />}
    </>
  )
}

function BodyRow() {
  const body = useBody()
  const [measuring, setMeasuring] = useState(false)
  const data = body.data
  if (!data) return null
  const weight = data.weight?.value
  const trend = data.weekly_trend
  const title = weight ? `Вес ${num(weight, 1)} кг` : 'Вес не записан'
  const secondary = trend !== null ? `${trend > 0 ? '+' : '−'}${num(Math.abs(trend), 1)} кг за неделю` : 'Замеров пока мало'
  return (
    <>
      <Row
        testid="today-body"
        wrap
        leading={<Scale size={20} aria-hidden />}
        title={title}
        secondary={secondary}
        onPress={() => navigate('goals')}
        trailing={
          <Button variant="text" className="mr-2 shrink-0" onClick={() => setMeasuring(true)} data-testid="today-body-measure">
            Замерить
          </Button>
        }
      />
      {measuring && <MeasureSheet onClose={() => setMeasuring(false)} />}
    </>
  )
}

export function HealthRows({ features, today }: HealthRowsProps) {
  const sport = features.on('sport')
  const food = features.on('nutrition')
  const body = features.on('body')
  if (!sport && !food && !body) return null
  return (
    <List testid="health-rows" className="empty:hidden">
      {sport && <WorkoutRow today={today} weights={features.on('sport.weights')} />}
      {food && <CaloriesRow today={today} />}
      {body && <BodyRow />}
    </List>
  )
}
