import { Plus } from 'lucide-react'
import type { FeatureSwitches } from '../../../features'
import { dayMonth, relativeDay, weekdayFull } from '../../../lib/dates'
import type { Occurrence } from '../../../types'
import type { DaySummary } from '../../../wellness'
import { Button, List, Section } from '../../../ui'
import DayRecords from '../../../components/wellness/DayRecords'
import { OccurrenceRow } from '../../today/OccurrenceRow'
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
  return (
    <div data-testid="day-panel">
      <Section
        title={dayTitle(date, today)}
        action={
          <Button variant="text" icon={Plus} onClick={() => onAdd(date)} data-testid="day-add-task">
            Задача
          </Button>
        }
      >
        {items.length === 0 ? (
          <p className="px-4 pb-2 text-body text-muted md:px-0" data-testid="day-empty">
            На этот день задач нет.
          </p>
        ) : (
          <List>
            {items.map((o) => (
              <OccurrenceRow
                key={o.id}
                occurrence={o}
                today={today}
                onOpen={() => onOpen(o)}
                onComplete={() => actions.complete(o)}
                busy={actions.busy}
              />
            ))}
          </List>
        )}
      </Section>
      <DayRecords date={date} today={today} day={summary} features={features} />
    </div>
  )
}
