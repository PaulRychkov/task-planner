import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useOccurrences } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, dayMonth, weekdayFull } from '../../lib/dates'
import { planDay } from '../../lib/dayPlan'
import { useNowMinutes, useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { AddAction, Await, Button, Empty } from '../../ui'
import { useTaskEditor } from '../plan/editor/useTaskEditor'
import { DayView } from './DayView'
import { HealthRows } from './HealthRows'
import { NowCard } from './NowCard'
import { OccurrenceSheet } from './OccurrenceSheet'
import { OverdueBlock } from './OverdueBlock'
import { useOccurrenceActions } from './occurrenceActions'

const LOOKBACK_DAYS = 60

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
  const empty = plan.schedule.length + plan.goals.length + plan.tasks.length + plan.overdue.length === 0

  return (
    <Screen
      testid="today-screen"
      title={`${weekdayFull(today)}, ${dayMonth(today)}`}
      width="wide"
      actions={<AddAction label="Добавить задачу" onClick={addTask} testid="task-add" />}
    >
      <Await resource={occurrences}>
        {() => (
          <Columns side={<HealthRows features={features} today={today} />}>
            <NowCard plan={plan} now={now} />
            {plan.overdue.length > 0 && (
              <OverdueBlock items={plan.overdue} today={today} actions={actions} onOpen={(o) => setOpenId(o.id)} />
            )}
            <DayView plan={plan} date={today} today={today} now={now} actions={actions} onOpen={(o) => setOpenId(o.id)} />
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
        )}
      </Await>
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
