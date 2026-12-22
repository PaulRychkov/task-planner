import { useMemo } from 'react'
import { Plus } from 'lucide-react'
import type { FeatureSwitches } from '../../../features'
import { dayMonth, relativeDay, weekdayFull } from '../../../lib/dates'
import { planDay } from '../../../lib/dayPlan'
import { useNowMinutes } from '../../../lib/useToday'
import type { Occurrence } from '../../../types'
import type { DaySummary } from '../../../wellness'
import { Button } from '../../../ui'
import DayRecords from '../../../components/wellness/DayRecords'
import { DayView } from '../../today/DayView'
import type { OccurrenceActions } from '../../today/occurrenceActions'

interface DayPanelProps {
  date: string
  today: string
  items: Occurrence[]
  summary?: DaySummary
  features: FeatureSwitches
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
  onAdd: (date: string) => void
}

export function dayTitle(date: string, today: string): string {
  const relative = relativeDay(date, today)
  return relative === 'Сегодня' || relative === 'Завтра' || relative === 'Вчера'
    ? `${relative}, ${dayMonth(date)}`
    : `${weekdayFull(date)}, ${dayMonth(date)}`
}

export function DayPanel({ date, today, items, summary, features, actions, onOpen, onAdd }: DayPanelProps) {
  const clock = useNowMinutes()
  const now = date === today ? clock : null
  const plan = useMemo(() => planDay(items, date, now), [items, date, now])
  const empty = plan.schedule.length + plan.goals.length + plan.tasks.length === 0
  return (
    <div data-testid="day-panel">
      <div className="flex min-h-11 items-center justify-between gap-3 px-1 md:px-0">
        <h2 className="min-w-0 text-section font-semibold">{dayTitle(date, today)}</h2>
        <Button variant="text" icon={Plus} onClick={() => onAdd(date)} data-testid="day-add-task">
          Задача
        </Button>
      </div>
      {empty && (
        <p className="px-1 pb-2 text-body text-muted md:px-0" data-testid="day-empty">
          На этот день задач нет.
        </p>
      )}
      <div>
        <DayView quiet plan={plan} date={date} today={today} now={now} actions={actions} onOpen={onOpen} />
      </div>
      <div className="mt-6">
        <DayRecords date={date} today={today} day={summary} features={features} />
      </div>
    </div>
  )
}
