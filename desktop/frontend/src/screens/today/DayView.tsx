import type { DayPlan } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import type { Occurrence } from '../../types'
import { List, Section } from '../../ui'
import { GoalRow } from './DayRows'
import { OccurrenceRow } from './OccurrenceRow'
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
      {plan.tasks.length > 0 && (
        <Section quiet={quiet} title="Дела" testid="day-tasks" action={<Note testid="tasks-note">{`${closedTasks} из ${plan.tasks.length} выполнено`}</Note>}>
          <List>
            {plan.tasks.map((o) => (
              <OccurrenceRow
                key={o.id}
                occurrence={o}
                today={today}
                showTime={false}
                onOpen={() => onOpen(o)}
                onComplete={() => actions.complete(o)}
                busy={actions.busy}
              />
            ))}
          </List>
        </Section>
      )}
      {plan.schedule.length > 0 && (
        <Section quiet={quiet} title="Распорядок" testid="day-schedule">
          <Timeline items={plan.schedule} foldPast={now !== null} actions={actions} onOpen={onOpen} />
        </Section>
      )}
      {plan.goals.length > 0 && (
        <Section quiet={quiet} title="Цели по времени" testid="day-goals" action={<Note testid="goals-note">{goalsNote(plan, date, today)}</Note>}>
          <List>
            {plan.goals.map((item) => (
              <GoalRow key={item.occurrence.id} item={item} onOpen={() => onOpen(item.occurrence)} />
            ))}
          </List>
        </Section>
      )}
    </>
  )
}
