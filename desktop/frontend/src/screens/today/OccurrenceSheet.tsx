import { CalendarClock, Pencil, RotateCcw, SkipForward } from 'lucide-react'
import { relativeDay } from '../../lib/dates'
import { describeRecurrence } from '../../lib/recurrence'
import { duration } from '../../lib/format'
import { canPostponeOccurrence, isBlock, isGoal, isOpen, timeRange, titleOf, topicLabel } from '../../lib/occurrences'
import type { Occurrence, Task } from '../../types'
import { Barbell, Button, List, Progress, Row, Sheet } from '../../ui'
import type { OccurrenceActions } from './occurrenceActions'

const STEP_MINUTES = 25

interface OccurrenceSheetProps {
  occurrence: Occurrence
  today: string
  actions: OccurrenceActions
  onClose: () => void
  onEdit: (task: Task) => void
  onRecord?: () => void
}

function Facts({ occurrence, today }: { occurrence: Occurrence; today: string }) {
  const task = occurrence.task
  const time = timeRange(occurrence)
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
  const left = Math.max(0, target - done)
  return (
    <div className="px-4 py-3 md:px-6" data-testid="time-progress">
      <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-body">
        <span className="whitespace-nowrap">
          Сделано {duration(done)} из {duration(target)}
        </span>
        <span className="whitespace-nowrap text-secondary text-muted">{left > 0 ? `осталось ${duration(left)}` : 'цель выполнена'}</span>
      </p>
      <Progress value={done} target={target} tone={left === 0 ? 'ok' : 'plain'} label="Сделано времени" />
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

function completeLabel(occurrence: Occurrence): string {
  if (isBlock(occurrence)) return 'Состоялось'
  return isGoal(occurrence) ? 'Цель выполнена' : 'Выполнено'
}

export function OccurrenceSheet({ occurrence, today, actions, onClose, onEdit, onRecord }: OccurrenceSheetProps) {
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
            {completeLabel(occurrence)}
          </Button>
        ) : undefined
      }
    >
      <Facts occurrence={occurrence} today={today} />
      <TimeProgress occurrence={occurrence} actions={actions} />
      <List flush className="mt-2">
        {onRecord && <Row testid="sheet-record-workout" title="Записать тренировку" leading={<Barbell size={20} aria-hidden />} onPress={close(onRecord)} />}
        {canPostponeOccurrence(occurrence) && (
          <Row
            testid="sheet-postpone"
            title={occurrence.date > today ? 'Отложить на день' : 'Отложить на завтра'}
            leading={<CalendarClock size={20} aria-hidden />}
            onPress={close(() => actions.postpone(occurrence))}
          />
        )}
        {(occurrence.status === 'completed' || occurrence.status === 'skipped') && (
          <Row
            testid="sheet-reopen"
            title="Вернуть в невыполненные"
            leading={<RotateCcw size={20} aria-hidden />}
            onPress={close(() => actions.reopen(occurrence))}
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
