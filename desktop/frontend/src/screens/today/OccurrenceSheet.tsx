import { CalendarClock, Pencil, RotateCcw, SkipForward } from 'lucide-react'
import { Meta, MetaPart, TopicName } from '../../components/Meta'
import { relativeDay } from '../../lib/dates'
import { describeRecurrence } from '../../lib/recurrence'
import { duration } from '../../lib/format'
import { canPostponeOccurrence, isBlock, isGoal, isOpen, timeRange, titleOf } from '../../lib/occurrences'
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
  const note = occurrence.day_change?.note ?? occurrence.moved_note
  return (
    <div className="px-4 pb-2 md:px-6">
      <Meta className="text-secondary text-muted">
        <MetaPart>{`${relativeDay(occurrence.date, today)}${time ? `, ${time}` : ''}`}</MetaPart>
        <TopicName task={task} />
        {note && <MetaPart>{note}</MetaPart>}
        {task && !occurrence.day_change && <MetaPart>{describeRecurrence(task)}</MetaPart>}
      </Meta>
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

type CardProps = Omit<OccurrenceSheetProps, 'onClose'> & { after: () => void }

function CompleteButton({ occurrence, actions, after }: CardProps) {
  return (
    <Button
      variant="primary"
      block
      disabled={actions.busy}
      onClick={() => {
        actions.complete(occurrence)
        after()
      }}
      data-testid="sheet-complete"
    >
      {completeLabel(occurrence)}
    </Button>
  )
}

function Details({ occurrence, today, actions, onEdit, onRecord, after }: CardProps) {
  const task = occurrence.task
  const close = (work: () => void) => () => {
    work()
    after()
  }
  return (
    <>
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
    </>
  )
}

export function OccurrenceSheet({ onClose, ...card }: OccurrenceSheetProps) {
  return (
    <Sheet
      title={titleOf(card.occurrence)}
      onClose={onClose}
      size="form"
      testid="occurrence-sheet"
      footer={isOpen(card.occurrence) ? <CompleteButton {...card} after={onClose} /> : undefined}
    >
      <Details {...card} after={onClose} />
    </Sheet>
  )
}

const stay = () => {}

export function TaskPanel(card: Omit<OccurrenceSheetProps, 'onClose'>) {
  return (
    <section data-testid="task-panel" aria-label={titleOf(card.occurrence)} className="overflow-hidden rounded-xl border border-hairline bg-surface">
      <h2 className="break-words px-4 pb-1 pt-4 text-title font-semibold md:px-6">{titleOf(card.occurrence)}</h2>
      <Details {...card} after={stay} />
      {isOpen(card.occurrence) && (
        <div className="border-t border-hairline px-4 py-3 md:px-6">
          <CompleteButton {...card} after={stay} />
        </div>
      )}
    </section>
  )
}
