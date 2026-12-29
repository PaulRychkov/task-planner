import { useState, type ReactNode } from 'react'
import { useSportSummary, useWorkoutsOn } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import type { DayPlan, ScheduleItem } from '../../lib/dayPlan'
import { isOpen, titleOf } from '../../lib/occurrences'
import type { PlannedWorkout } from '../../wellness'
import WorkoutEditor from '../sport/editor/WorkoutEditor'

export interface WorkoutAction {
  occurrenceId: string
  record: () => void
}

const fold = (text: string): string => text.toLowerCase().replace(/ё/g, 'е').trim()

const isAhead = (item: ScheduleItem): boolean => item.block && item.moment !== 'past' && isOpen(item.occurrence)

const holds = (item: ScheduleItem, planned: PlannedWorkout): boolean =>
  item.occurrence.task?.measured_by === 'workout' || fold(titleOf(item.occurrence)).includes(fold(planned.title))

export function useTodayWorkout(features: FeatureSwitches, today: string, plan: DayPlan): { row: WorkoutAction | null; editor: ReactNode } {
  const sport = features.on('sport')
  const summary = useSportSummary(sport)
  const recorded = useWorkoutsOn(today, sport)
  const [writing, setWriting] = useState<PlannedWorkout | null>(null)
  const next = summary.data?.next
  const due = sport && next?.date === today && recorded.data && !recorded.data.some((w) => w.data.status !== 'skipped') ? next : null
  const session = due ? plan.schedule.find((item) => isAhead(item) && holds(item, due)) : undefined
  const row = due && session ? { occurrenceId: session.occurrence.id, record: () => setWriting(due) } : null
  const close = () => setWriting(null)
  const editor = writing ? (
    <WorkoutEditor date={today} planned={writing} weights={features.on('sport.weights')} onClose={close} onSaved={close} />
  ) : null
  return { row, editor }
}
