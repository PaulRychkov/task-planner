import { dayMonth, relativeDay, weekdayFull } from '../../../lib/dates'
import type { Occurrence } from '../../../types'
import { Empty, List, Section } from '../../../ui'
import { OccurrenceRow } from '../../today/OccurrenceRow'
import type { OccurrenceActions } from '../../today/occurrenceActions'

interface AgendaProps {
  dates: string[]
  today: string
  byDate: Map<string, Occurrence[]>
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

function heading(date: string, today: string): string {
  const relative = relativeDay(date, today)
  const base = `${weekdayFull(date)}, ${dayMonth(date)}`
  return relative === 'Сегодня' || relative === 'Завтра' ? `${relative} · ${base}` : base
}

export function Agenda({ dates, today, byDate, actions, onOpen }: AgendaProps) {
  const filled = dates.filter((date) => (byDate.get(date)?.length ?? 0) > 0)
  if (filled.length === 0) return <Empty testid="agenda-empty" title="На этой неделе задач нет">Добавьте задачу или выберите другую неделю.</Empty>
  return (
    <div data-testid="agenda">
      {filled.map((date) => (
        <Section key={date} title={heading(date, today)} testid={`agenda-${date}`}>
          <List>
            {(byDate.get(date) ?? []).map((o) => (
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
        </Section>
      ))}
    </div>
  )
}
