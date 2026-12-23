import { useMemo } from 'react'
import DayRecords from '../../../../components/wellness/DayRecords'
import type { FeatureSwitches } from '../../../../features'
import { planDay } from '../../../../lib/dayPlan'
import { useNowMinutes } from '../../../../lib/useToday'
import type { Occurrence } from '../../../../types'
import { Sheet } from '../../../../ui'
import type { DaySummary } from '../../../../wellness'
import { DayView } from '../../../today/DayView'
import type { OccurrenceActions } from '../../../today/occurrenceActions'
import { dayTitle } from '../DayPanel'

interface RecordsSheetProps {
  date: string
  today: string
  summary?: DaySummary
  features: FeatureSwitches
  onClose: () => void
}

export type RecordsPart = 'sport' | 'nutrition'

const HIDDEN: Record<RecordsPart, string> = { sport: 'nutrition.calendar', nutrition: 'sport.calendar' }

export function RecordsSheet({ date, today, summary, features, part, onClose }: RecordsSheetProps & { part: RecordsPart }) {
  const narrowed: FeatureSwitches = { ...features, on: (key) => key !== HIDDEN[part] && features.on(key) }
  return (
    <Sheet title={dayTitle(date, today)} onClose={onClose} size="form" testid="records-sheet">
      <div className="px-4 pb-4 pt-1">
        <DayRecords date={date} today={today} day={summary} features={narrowed} />
      </div>
    </Sheet>
  )
}

interface DaySheetProps extends RecordsSheetProps {
  items: Occurrence[]
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

export function DaySheet({ date, today, summary, features, items, actions, onOpen, onClose }: DaySheetProps) {
  const clock = useNowMinutes()
  const now = date === today ? clock : null
  const plan = useMemo(() => ({ ...planDay(items, date, now), schedule: [] }), [items, date, now])
  return (
    <Sheet title={dayTitle(date, today)} onClose={onClose} size="form" testid="day-sheet">
      <div className="px-4 pb-4 pt-1">
        <DayView quiet plan={plan} date={date} today={today} now={now} actions={actions} onOpen={onOpen} />
        <div className="mt-6 first:mt-0">
          <DayRecords date={date} today={today} day={summary} features={features} />
        </div>
      </div>
    </Sheet>
  )
}
