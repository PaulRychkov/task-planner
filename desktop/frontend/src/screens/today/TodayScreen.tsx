import { useMemo, useState } from 'react'
import { useOccurrences } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, dayMonth, weekdayFull, weekdayOf } from '../../lib/dates'
import { planDay } from '../../lib/dayPlan'
import { useNowMinutes, useToday } from '../../lib/useToday'
import { Screen } from '../../shell/Screen'
import type { Occurrence } from '../../types'
import { AddAction, Await, Empty, useDesktop, useMedia } from '../../ui'
import { useTaskEditor } from '../plan/editor/useTaskEditor'
import { DayList } from './DayList'
import { DayRibbon } from './DayRibbon'
import { OccurrenceSheet, TaskPanel } from './OccurrenceSheet'
import { groupDay } from './dayGroups'
import { useOccurrenceActions } from './occurrenceActions'
import { useMoveOverdue } from './useMoveOverdue'
import { useTodayWorkout } from './useTodayWorkout'

const LOOKBACK_DAYS = 60

export default function TodayScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const desktop = useDesktop()
  const sideBySide = useMedia('(min-width: 1024px)')
  const occurrences = useOccurrences(addDays(today, -LOOKBACK_DAYS), today)
  const actions = useOccurrenceActions()
  const editor = useTaskEditor()
  const [openId, setOpenId] = useState<string | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const now = useNowMinutes()
  const plan = useMemo(() => planDay(occurrences.data ?? [], today, now), [occurrences.data, today, now])
  const groups = useMemo(() => groupDay(plan), [plan])
  const workout = useTodayWorkout(features, today, plan)
  const overdue = useMoveOverdue(plan.overdue, today, actions)
  const opened = occurrences.data?.find((o) => o.id === openId)
  const picked = sideBySide ? (groups.all.find((o) => o.id === pickedId) ?? groups.first) : undefined
  const add = <AddAction label="Добавить задачу" onClick={() => editor.open(null, today)} testid="task-add" />
  const open = (occurrence: Occurrence) => (sideBySide ? setPickedId : setOpenId)(occurrence.id)
  const recordFor = (occurrence: Occurrence) => (workout.row?.occurrenceId === occurrence.id ? workout.row.record : undefined)

  const list = (
    <div className="pb-20 md:pb-0">
      <DayList
        groups={groups}
        effort={plan.effort}
        today={today}
        now={now}
        actions={actions}
        selected={picked?.id}
        overdueAction={overdue.button}
        onOpen={open}
      />
      {groups.total === 0 && (
        <Empty testid="today-empty" title="На сегодня ничего нет">
          Добавьте задачу или отдохните.
        </Empty>
      )}
    </div>
  )

  return (
    <Screen
      testid="today-screen"
      title={desktop ? dayMonth(today) : `${weekdayOf(today)}, ${dayMonth(today)}`}
      subtitle={desktop ? weekdayFull(today) : undefined}
      width="wide"
      pinned
      actions={
        <>
          {groups.total > 0 && (
            <span data-testid="day-counter" className="px-2 text-secondary tabular-nums text-muted">
              {groups.done} из {groups.total}
            </span>
          )}
          {desktop && add}
        </>
      }
    >
      {!desktop && add}
      <Await resource={occurrences}>
        {() =>
          sideBySide && groups.total > 0 ? (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,420px)] items-start gap-6">
              {list}
              <aside className="min-w-0">
                {picked && (
                  <TaskPanel
                    occurrence={picked}
                    today={today}
                    actions={actions}
                    onEdit={(task) => editor.open(task)}
                    onRecord={recordFor(picked)}
                  />
                )}
                <DayRibbon items={plan.schedule} now={now} selected={picked?.id} onSelect={open} />
              </aside>
            </div>
          ) : (
            list
          )
        }
      </Await>
      {opened && !sideBySide && (
        <OccurrenceSheet
          occurrence={opened}
          today={today}
          actions={actions}
          onClose={() => setOpenId(null)}
          onEdit={(task) => editor.open(task)}
          onRecord={recordFor(opened)}
        />
      )}
      {actions.dialogs}
      {overdue.dialog}
      {workout.editor}
      {editor.element}
    </Screen>
  )
}
