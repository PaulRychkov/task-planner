import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useOccurrences } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, dayMonth, minutesToTime, weekdayFull } from '../../lib/dates'
import { planDay, type DayPlan } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { titleOf } from '../../lib/occurrences'
import { useNowMinutes, useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { Await, Button, Empty, Fab, List, Progress, Section } from '../../ui'
import type { Occurrence } from '../../types'
import { useTaskEditor } from '../plan/editor/useTaskEditor'
import { GoalRow, ScheduleRow } from './DayRows'
import { HealthRows } from './HealthRows'
import { OccurrenceRow } from './OccurrenceRow'
import { OccurrenceSheet } from './OccurrenceSheet'
import { OverdueBlock } from './OverdueBlock'
import { useOccurrenceActions } from './occurrenceActions'

const LOOKBACK_DAYS = 60

function Moment({ plan }: { plan: DayPlan }) {
  if (plan.current) {
    const o = plan.current.occurrence
    const until = plan.current.end > plan.current.start ? ` до ${minutesToTime(plan.current.end)}` : ''
    return <span className="block truncate text-ink" data-testid="today-now">Сейчас: {titleOf(o)}{until}</span>
  }
  if (plan.next) {
    return (
      <span className="block truncate text-ink" data-testid="today-now">
        Дальше: {titleOf(plan.next.occurrence)} в {minutesToTime(plan.next.start)}
      </span>
    )
  }
  if (plan.schedule.length > 0) return <span className="block truncate" data-testid="today-now">Распорядок на сегодня закончен</span>
  return null
}

function DayProgress({ plan }: { plan: DayPlan }) {
  if (plan.total === 0) return <span className="block truncate">Задач на сегодня нет</span>
  const parts = [plan.done === plan.total ? `Всё выполнено: ${plan.done} из ${plan.total}` : `Выполнено ${plan.done} из ${plan.total}`]
  if (plan.effort.target > 0) parts.push(`на цели ${duration(plan.effort.done)} из ${duration(plan.effort.target)}`)
  return (
    <>
      <Moment plan={plan} />
      <span className="block truncate">{parts.join(' · ')}</span>
      <span className="mt-1 block max-w-[480px]">
        <Progress
          value={plan.effort.target > 0 ? plan.effort.done : plan.done}
          target={plan.effort.target > 0 ? plan.effort.target : plan.total}
          label="Сделано за день"
          thin
        />
      </span>
    </>
  )
}

export default function TodayScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const occurrences = useOccurrences(addDays(today, -LOOKBACK_DAYS), today)
  const actions = useOccurrenceActions()
  const editor = useTaskEditor()
  const [openId, setOpenId] = useState<string | null>(null)
  const now = useNowMinutes()
  const plan = useMemo(() => planDay(occurrences.data ?? [], today, now), [occurrences.data, today, now])
  const opened = occurrences.data?.find((o) => o.id === openId)
  const addTask = () => editor.open(null, today)
  const handlers = (o: Occurrence) => ({ onOpen: () => setOpenId(o.id), onComplete: () => actions.complete(o), busy: actions.busy })
  const empty = plan.schedule.length + plan.goals.length + plan.tasks.length + plan.overdue.length === 0

  return (
    <Screen
      testid="today-screen"
      title={`${weekdayFull(today)}, ${dayMonth(today)}`}
      subtitle={occurrences.data ? <DayProgress plan={plan} /> : undefined}
      width="wide"
      actions={
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={addTask} data-testid="task-add">
          Добавить задачу
        </Button>
      }
    >
      <Await resource={occurrences}>
        {() => (
          <>
            <Columns side={<HealthRows features={features} today={today} />}>
              {plan.overdue.length > 0 && (
                <OverdueBlock items={plan.overdue} today={today} actions={actions} onOpen={(o) => setOpenId(o.id)} />
              )}
              {plan.goals.length > 0 && (
                <Section title="Цели по времени" testid="today-goals">
                  <List>
                    {plan.goals.map((item) => (
                      <GoalRow key={item.occurrence.id} item={item} {...handlers(item.occurrence)} />
                    ))}
                  </List>
                </Section>
              )}
              {plan.schedule.length > 0 && (
                <Section title="Распорядок" testid="today-timed">
                  <List>
                    {plan.schedule.map((item) => (
                      <ScheduleRow key={item.occurrence.id} item={item} now={now} {...handlers(item.occurrence)} />
                    ))}
                  </List>
                </Section>
              )}
              {plan.tasks.length > 0 && (
                <Section title="Задачи" testid="today-untimed">
                  <List>
                    {plan.tasks.map((o) => (
                      <OccurrenceRow key={o.id} occurrence={o} today={today} showTime={false} {...handlers(o)} />
                    ))}
                  </List>
                </Section>
              )}
              {empty && (
                <Empty
                  testid="today-empty"
                  title="На сегодня ничего нет"
                  action={
                    <Button variant="tonal" icon={Plus} onClick={addTask}>
                      Добавить задачу
                    </Button>
                  }
                >
                  Добавьте задачу или отдохните.
                </Empty>
              )}
            </Columns>
          </>
        )}
      </Await>
      <Fab icon={Plus} label="Добавить задачу" onClick={addTask} data-testid="task-add-fab" />
      {opened && (
        <OccurrenceSheet
          occurrence={opened}
          today={today}
          actions={actions}
          onClose={() => setOpenId(null)}
          onEdit={(task) => editor.open(task)}
        />
      )}
      {actions.dialogs}
      {editor.element}
    </Screen>
  )
}
