import { useState, type ReactNode } from 'react'
import { Dumbbell, Flame, Scale, type LucideIcon } from 'lucide-react'
import { useBody, useDayOverview, useSportSummary, useWorkoutsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { relativeDay } from '../../lib/dates'
import { navigate } from '../../nav/router'
import { Button, List, cn } from '../../ui'
import { num } from '../../wellness'
import MeasureSheet from '../goals/MeasureSheet'
import MealEditor from '../nutrition/editor/MealEditor'
import WorkoutEditor from '../sport/editor/WorkoutEditor'

interface HealthRowsProps {
  features: FeatureSwitches
  today: string
}

interface HealthCardProps {
  testid: string
  icon: LucideIcon
  title: ReactNode
  secondary?: ReactNode
  onOpen: () => void
  action?: { label: string; testid: string; onPress: () => void }
}

function HealthCard({ testid, icon: Icon, title, secondary, onOpen, action }: HealthCardProps) {
  return (
    <li data-testid={testid} className="relative after:absolute after:bottom-0 after:left-4 after:right-0 after:h-px after:bg-hairline last:after:hidden">
      <button type="button" onClick={onOpen} className="flex w-full min-w-0 items-start gap-3 min-h-11 rounded-[inherit] px-4 py-2.5 text-left transition-colors active:bg-tint hover:bg-fill">
        <Icon size={20} className="mt-0.5 shrink-0 text-ink2" aria-hidden />
        <span className="min-w-0 flex-1 break-words text-body">{title}</span>
      </button>
      <div className={cn('flex items-center gap-3 pl-[52px]', action ? 'min-h-11 pb-1 pr-2' : 'pb-3 pr-4')}>
        <span className="min-w-0 flex-1 break-words text-secondary text-muted">{secondary}</span>
        {action && (
          <Button variant="tonal" className="shrink-0" onClick={action.onPress} data-testid={action.testid}>
            {action.label}
          </Button>
        )}
      </div>
    </li>
  )
}

function WorkoutRow({ today, weights }: { today: string; weights: boolean }) {
  const summary = useSportSummary()
  const done = useWorkoutsOn(today)
  const [writing, setWriting] = useState(false)
  const next = summary.data?.next ?? null
  const finished = done.data?.find((w) => w.data.status !== 'skipped')
  if (!summary.data || !done.data) return null
  if (finished) {
    return <HealthCard testid="today-workout" icon={Dumbbell} title={finished.data.title} secondary="Тренировка записана" onOpen={() => navigate('sport')} />
  }
  if (!next) return null
  const isToday = next.date === today
  return (
    <>
      <HealthCard
        testid="today-workout"
        icon={Dumbbell}
        title={next.title}
        secondary={isToday ? 'Тренировка сегодня' : `Следующая: ${relativeDay(next.date, today).toLowerCase()}`}
        onOpen={() => navigate('sport')}
        action={isToday ? { label: 'Записать', testid: 'today-workout-record', onPress: () => setWriting(true) } : undefined}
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
      <HealthCard
        testid="today-calories"
        icon={Flame}
        title={title}
        secondary={secondary}
        onOpen={() => navigate('nutrition')}
        action={{ label: 'Добавить', testid: 'today-meal-add', onPress: () => setAdding(true) }}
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
      <HealthCard
        testid="today-body"
        icon={Scale}
        title={title}
        secondary={secondary}
        onOpen={() => navigate('goals')}
        action={{ label: 'Замерить', testid: 'today-body-measure', onPress: () => setMeasuring(true) }}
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
