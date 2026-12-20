import { relativeDay } from '../../../lib/dates'
import { describeRecurrence } from '../../../lib/recurrence'
import { timeLabel, topicLabel } from '../../../lib/occurrences'
import { Row } from '../../../ui'
import { DoneButton } from '../../today/OccurrenceRow'
import type { TaskGroup, TaskItem } from './groupTasks'

interface TaskRowProps {
  item: TaskItem
  group: TaskGroup['key']
  today: string
  onOpen: () => void
  onComplete: () => void
  busy: boolean
}

function secondary(item: TaskItem, group: TaskGroup['key'], today: string): string {
  const { task, occurrence } = item
  const when = occurrence && group !== 'today' ? `${relativeDay(occurrence.date, today)}${timeLabel(occurrence) ? `, ${timeLabel(occurrence)}` : ''}` : ''
  const repeat = task.recurrence_kind === 'once' ? '' : describeRecurrence(task)
  return [when, topicLabel(task), repeat].filter(Boolean).join(' · ')
}

export function TaskRow({ item, group, today, onOpen, onComplete, busy }: TaskRowProps) {
  const closable = item.occurrence && (group === 'overdue' || group === 'today')
  return (
    <Row
      testid="task-row"
      title={item.task.title}
      secondary={secondary(item, group, today)}
      muted={group === 'done' || group === 'off'}
      onPress={onOpen}
      chevron={!closable}
      trailing={closable ? <DoneButton occurrence={item.occurrence!} onComplete={onComplete} busy={busy} /> : undefined}
    />
  )
}
