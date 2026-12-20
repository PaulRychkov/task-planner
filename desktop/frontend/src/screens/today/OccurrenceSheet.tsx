import { CalendarClock, Pencil, SkipForward } from 'lucide-react'
import { relativeDay } from '../../lib/dates'
import { describeRecurrence } from '../../lib/recurrence'
import { duration } from '../../lib/format'
import { canPostponeOccurrence, isOpen, timeLabel, titleOf, topicLabel } from '../../lib/occurrences'
import type { Occurrence, Task } from '../../types'
import { Button, List, Progress, Row, Sheet } from '../../ui'
import type { OccurrenceActions } from './occurrenceActions'

const STEP_MINUTES = 25

interface OccurrenceSheetProps {
  occurrence: Occurrence
  today: string
  actions: OccurrenceActions
  onClose: () => void
  onEdit: (task: Task) => void
}

function Facts({ occurrence, today }: { occurrence: Occurrence; today: string }) {
  const task = occurrence.task
  const time = timeLabel(occurrence)
  const lines = [
    `${relativeDay(occurrence.date, today)}${time ? `, ${time}` : ''}`,
    topicLabel(task),
    task ? describeRecurrence(task) : undefined,
  ].filter(Boolean)
  return (
    <div className="px-4 pb-2 md:px-6">
      <p className="text-secondary text-muted">{lines.join(' · ')}</p>
      {task?.description && <p className="mt-2 whitespace-pre-line break-words text-body">{task.description}</p>}
    </div>
  )
}

function TimeProgress({ occurrence, actions }: { occurrence: Occurrence; actions: OccurrenceActions }) {
  const target = occurrence.task?.effort_minutes
  if (!target) return null
  const done = occurrence.progress_minutes
  const open = isOpen(occurrence)
  return (
    <div className="px-4 py-3 md:px-6" data-testid="time-progress">
      <p className="mb-2 text-body">
        Сделано {duration(done)} из {duration(target)}
      </p>
      <Progress value={done} target={target} label="Сделано времени" />
      {open && (
        <div className="mt-3 flex gap-2">
          <Button
            className="flex-1"
            disabled={actions.busy || done <= 0}
            onClick={() => actions.progress(occurrence, -STEP_MINUTES)}
            data-testid="progress-minus"
          >
            −{STEP_MINUTES} мин
          </Button>
          <Button className="flex-1" disabled={actions.busy} onClick={() => actions.progress(occurrence, STEP_MINUTES)} data-testid="progress-plus">
            +{STEP_MINUTES} мин
          </Button>
        </div>
      )}
    </div>
  )
}

export function OccurrenceSheet({ occurrence, today, actions, onClose, onEdit }: OccurrenceSheetProps) {
  const task = occurrence.task
  const open = isOpen(occurrence)
  const close = (work: () => void) => () => {
    work()
    onClose()
  }
  return (
    <Sheet
      title={titleOf(occurrence)}
      onClose={onClose}
      size="form"
      testid="occurrence-sheet"
      footer={
        open ? (
          <Button variant="primary" block disabled={actions.busy} onClick={close(() => actions.complete(occurrence))} data-testid="sheet-complete">
            Выполнено
          </Button>
        ) : undefined
      }
    >
      <Facts occurrence={occurrence} today={today} />
      <TimeProgress occurrence={occurrence} actions={actions} />
      <List className="mt-2 border-x-0 md:rounded-none md:border-x-0">
        {canPostponeOccurrence(occurrence) && (
          <Row
            testid="sheet-postpone"
            title={occurrence.date > today ? 'Отложить на день' : 'Отложить на завтра'}
            leading={<CalendarClock size={20} aria-hidden />}
            onPress={close(() => actions.postpone(occurrence))}
          />
        )}
        {occurrence.status === 'pending' && (
          <Row
            testid="sheet-skip"
            title="Пропустить"
            leading={<SkipForward size={20} aria-hidden />}
            onPress={close(() => actions.skip(occurrence))}
          />
        )}
        {task && (
          <Row testid="sheet-edit" title="Изменить задачу" leading={<Pencil size={20} aria-hidden />} onPress={close(() => onEdit(task))} />
        )}
      </List>
    </Sheet>
  )
}
