import { Repeat } from 'lucide-react'
import { Meta, MetaPart, TopicDot, TopicName } from '../../../components/Meta'
import { dayShort, daysBetween, minutesToTime } from '../../../lib/dates'
import { describeRecurrence } from '../../../lib/recurrence'
import { isGoal, isOpen, isRoutineTask, taskIsGoal, taskIsTimed, topicLabel } from '../../../lib/occurrences'
import { DoneMark, Mark, Row, cn } from '../../../ui'
import { DoneButton, type Goal } from '../../today/OccurrenceRow'
import type { TaskGroup, TaskItem } from './groupTasks'

interface TaskRowProps {
  item: TaskItem
  group: TaskGroup['key']
  today: string
  onOpen: () => void
  onComplete: () => void
  busy: boolean
}

const REPEATING: TaskGroup['key'][] = ['goals', 'schedule']

function goalOf({ task, occurrence }: TaskItem): Goal | undefined {
  const goal = occurrence ? isGoal(occurrence) : taskIsGoal(task)
  if (!goal) return undefined
  return { done: Math.max(0, occurrence?.progress_minutes ?? 0), target: task.effort_minutes ?? 0 }
}

function canMark({ occurrence }: TaskItem, group: TaskGroup['key'], today: string): boolean {
  if (!occurrence || !isOpen(occurrence)) return false
  return !REPEATING.includes(group) || occurrence.date <= today
}

function dayWord(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === -1) return 'Вчера'
  if (diff === 1) return 'Завтра'
  return diff === 0 ? '' : dayShort(date)
}

function valueText(item: TaskItem, group: TaskGroup['key'], today: string): string {
  const { task, occurrence } = item
  if (group === 'done' || group === 'off') return ''
  const goal = goalOf(item)
  const clock = taskIsTimed(task) ? minutesToTime(task.start_time_minutes!) : ''
  const day = occurrence && !REPEATING.includes(group) ? dayWord(occurrence.date, today) : ''
  const amount = goal ? (occurrence?.date === today ? `${goal.done} / ${goal.target} мин` : `${goal.target} мин`) : ''
  return [day, amount || clock].filter(Boolean).join(', ')
}

function secondaryOf({ task }: TaskItem, group: TaskGroup['key']) {
  if (REPEATING.includes(group) && isRoutineTask(task)) {
    return (
      <Meta>
        <span className="flex min-w-0 max-w-full items-center gap-1.5">
          <TopicDot topicId={task.topic_id} />
          <MetaPart>{describeRecurrence(task)}</MetaPart>
        </span>
      </Meta>
    )
  }
  if (!topicLabel(task)) return undefined
  return (
    <Meta>
      <TopicName task={task} />
    </Meta>
  )
}

export function TaskRow({ item, group, today, onOpen, onComplete, busy }: TaskRowProps) {
  const { task, occurrence } = item
  const value = valueText(item, group, today)
  const closed = group === 'done' || group === 'off'
  const mark =
    group === 'done' ? (
      <DoneMark />
    ) : canMark(item, group, today) ? (
      <DoneButton occurrence={occurrence!} goal={goalOf(item)} onComplete={onComplete} busy={busy} />
    ) : (
      <Mark>
        {isRoutineTask(task) ? <Repeat size={20} className="text-muted" aria-hidden /> : <span className="h-2 w-2 rounded-full bg-light" aria-hidden />}
      </Mark>
    )
  return (
    <Row
      testid="task-row"
      even
      title={<span className="line-clamp-2">{task.title}</span>}
      secondary={secondaryOf(item, group)}
      value={
        value ? (
          <span className={cn('whitespace-nowrap text-secondary font-medium tabular-nums', group === 'overdue' ? 'text-danger' : 'text-ink2')}>{value}</span>
        ) : undefined
      }
      muted={closed}
      onPress={onOpen}
      prefix={mark}
    />
  )
}
