import { useState } from 'react'
import { CalendarArrowDown } from 'lucide-react'
import { daysBetween } from '../../lib/dates'
import { count } from '../../lib/format'
import { canPostpone, distinctTasks } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { Button, Dialog, List, Section } from '../../ui'
import { OccurrenceRow } from './OccurrenceRow'
import type { OccurrenceActions } from './occurrenceActions'

interface OverdueBlockProps {
  items: Occurrence[]
  today: string
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

function shiftsByTask(items: Occurrence[], today: string): { id: string; title: string; days: number }[] {
  const earliest = new Map<string, string>()
  for (const o of items) {
    const known = earliest.get(o.task_id)
    if (!known || o.date < known) earliest.set(o.task_id, o.date)
  }
  return distinctTasks(items).map((task) => ({
    id: task.id,
    title: task.title,
    days: daysBetween(earliest.get(task.id) ?? today, today),
  }))
}

export function OverdueBlock({ items, today, actions, onOpen }: OverdueBlockProps) {
  const [asking, setAsking] = useState(false)
  const movable = items.filter((o) => canPostpone(o.task))
  const stay = items.length - movable.length
  const tasks = distinctTasks(movable)
  return (
    <Section
      title="Просрочено"
      count={items.length}
      testid="overdue-block"
      action={
        tasks.length > 0 ? (
          <Button variant="text" icon={CalendarArrowDown} onClick={() => setAsking(true)} data-testid="overdue-move">
            Перенести
          </Button>
        ) : undefined
      }
    >
      <List>
        {items.map((o) => (
          <OccurrenceRow
            key={o.id}
            occurrence={o}
            today={today}
            showDate
            showTime={false}
            onOpen={() => onOpen(o)}
            onComplete={() => actions.complete(o)}
            busy={actions.busy}
          />
        ))}
      </List>
      {asking && (
        <Dialog
          title="Перенести на сегодня?"
          testid="overdue-dialog"
          onDismiss={() => setAsking(false)}
          actions={[
            {
              label: 'Перенести',
              variant: 'primary',
              testid: 'overdue-confirm',
              onSelect: () => {
                setAsking(false)
                void actions.moveOverdue(tasks)
              },
            },
            { label: 'Отмена', variant: 'text', onSelect: () => setAsking(false), testid: 'overdue-cancel' },
          ]}
        >
          <p>Просроченное встанет на сегодня:</p>
          <ul className="my-2 space-y-1">
            {shiftsByTask(movable, today).map((shift) => (
              <li key={shift.id} className="break-words">
                {shift.title}
                <span className="text-muted"> · на {count(shift.days, 'день', 'дня', 'дней')}</span>
              </li>
            ))}
          </ul>
          {stay > 0 && <p className="text-muted">Ещё {stay} перенести нельзя: отметьте или пропустите.</p>}
        </Dialog>
      )}
    </Section>
  )
}
