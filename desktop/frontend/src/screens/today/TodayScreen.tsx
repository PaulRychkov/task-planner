import { useMemo, useState } from 'react'
import { useOccurrences } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, dayMonth, weekdayFull } from '../../lib/dates'
import { planDay } from '../../lib/dayPlan'
import { useNowMinutes, useToday } from '../../lib/useToday'
import { Screen } from '../../shell/Screen'
import { AddAction, Await, Empty, useDesktop } from '../../ui'
import { useTaskEditor } from '../plan/editor/useTaskEditor'
import { DayList } from './DayList'
import { OccurrenceSheet } from './OccurrenceSheet'
import { useOccurrenceActions } from './occurrenceActions'
import { useMoveOverdue } from './useMoveOverdue'
import { useTodayWorkout } from './useTodayWorkout'

const LOOKBACK_DAYS = 60

export default function TodayScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const desktop = useDesktop()
  const occurrences = useOccurrences(addDays(today, -LOOKBACK_DAYS), today)
  const actions = useOccurrenceActions()
  const editor = useTaskEditor()
  const [openId, setOpenId] = useState<string | null>(null)
  const now = useNowMinutes()
  const plan = useMemo(() => planDay(occurrences.data ?? [], today, now), [occurrences.data, today, now])
  const workout = useTodayWorkout(features, today, plan)
  const overdue = useMoveOverdue(plan.overdue, today, actions)
  const opened = occurrences.data?.find((o) => o.id === openId)
  const empty = plan.schedule.length + plan.goals.length + plan.tasks.length + plan.overdue.length === 0
  const add = <AddAction label="Добавить задачу" onClick={() => editor.open(null, today)} testid="task-add" />

  return (
    <Screen
      testid="today-screen"
      title={dayMonth(today)}
      subtitle={weekdayFull(today)}
      width="narrow"
      actions={
        overdue.button || desktop ? (
          <>
            {overdue.button}
            {desktop && add}
          </>
        ) : undefined
      }
    >
      {!desktop && add}
      <Await resource={occurrences}>
        {() => (
          <div className="pb-20 md:pb-0">
            <DayList plan={plan} today={today} actions={actions} onOpen={(o) => setOpenId(o.id)} />
            {empty && (
              <Empty testid="today-empty" title="На сегодня ничего нет">
                Добавьте задачу или отдохните.
              </Empty>
            )}
          </div>
        )}
      </Await>
      {opened && (
        <OccurrenceSheet
          occurrence={opened}
          today={today}
          actions={actions}
          onClose={() => setOpenId(null)}
          onEdit={(task) => editor.open(task)}
          onRecord={workout.row?.occurrenceId === opened.id ? workout.row.record : undefined}
        />
      )}
      {actions.dialogs}
      {overdue.dialog}
      {workout.editor}
      {editor.element}
    </Screen>
  )
}
