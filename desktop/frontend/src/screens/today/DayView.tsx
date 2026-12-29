import { aboutNode } from '../../components/Meta'
import type { DayPlan } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { counted } from '../../data/dayChanges'
import { isOpen, titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { List, Row, Section } from '../../ui'
import { GoalRow, RowValue } from './DayRows'
import { DoneButton } from './OccurrenceRow'
import { Timeline } from './Timeline'
import type { OccurrenceActions } from './occurrenceActions'

interface DayViewProps {
  plan: DayPlan
  date: string
  today: string
  now: number | null
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
  quiet?: boolean
}

function goalsNote(plan: DayPlan, date: string, today: string): string {
  const { done, target } = plan.effort
  if (date > today) return `${duration(target)} всего`
  if (date < today) return `${duration(done)} из ${duration(target)}`
  return done >= target ? 'всё выполнено' : `осталось ${duration(target - done)}`
}

function Note({ children, testid }: { children: string; testid: string }) {
  return (
    <span data-testid={testid} className="text-secondary text-muted tabular-nums">
      {children}
    </span>
  )
}

export function DayView({ plan, date, today, now, actions, onOpen, quiet }: DayViewProps) {
  const closedTasks = plan.tasks.filter((o) => o.status === 'completed').length
  return (
    <>
      {plan.schedule.length > 0 && (
        <Section compact={quiet} title="По времени" testid="day-schedule">
          <Timeline items={plan.schedule} foldPast={now !== null} actions={actions} onOpen={onOpen} />
        </Section>
      )}
      {plan.tasks.length > 0 && (
        <Section compact={quiet} title="Дела" testid="day-tasks" action={<Note testid="tasks-note">{`${closedTasks} из ${plan.tasks.filter(counted).length} выполнено`}</Note>}>
          <List>
            {plan.tasks.map((o) => (
              <Row
                key={o.id}
                testid="occurrence-row"
                even
                title={<span className="line-clamp-2">{titleOf(o)}</span>}
                secondary={aboutNode(o)}
                muted={!isOpen(o)}
                value={o.status === 'skipped' ? <RowValue tone="text-muted">{o.moved_note ?? 'пропущено'}</RowValue> : undefined}
                prefix={<DoneButton occurrence={o} onComplete={() => actions.complete(o)} busy={actions.busy} />}
                onPress={() => onOpen(o)}
              />
            ))}
          </List>
        </Section>
      )}
      {plan.goals.length > 0 && (
        <Section compact={quiet} title="Цели на день" testid="day-goals" action={<Note testid="goals-note">{goalsNote(plan, date, today)}</Note>}>
          <List>
            {plan.goals.map((item) => (
              <GoalRow key={item.occurrence.id} item={item} onOpen={() => onOpen(item.occurrence)} onComplete={() => actions.complete(item.occurrence)} busy={actions.busy} />
            ))}
          </List>
        </Section>
      )}
    </>
  )
}
