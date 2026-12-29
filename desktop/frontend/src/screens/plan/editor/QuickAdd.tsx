import { Calendar, Clock, Repeat, Tag, X, type LucideIcon } from 'lucide-react'
import type { ChangeEvent, MouseEvent, ReactNode } from 'react'
import { useDirtyGuard } from '../../../nav/dirtyGuard'
import { relativeDay } from '../../../lib/dates'
import { duration } from '../../../lib/format'
import { KIND_LABELS } from '../../../lib/recurrence'
import { topicOptions } from '../../../lib/tree'
import type { RecurrenceKind, Topic } from '../../../types'
import { Button, IconButton, Notice, Overlay, cn } from '../../../ui'
import { RecurrenceDetails, RecurrenceOptions } from './RecurrenceFields'
import { draftWithType, type TaskDraft } from './taskDraft'
import { useSaveTask } from './useSaveTask'
import { useTaskDraft } from './useTaskDraft'

interface QuickAddProps {
  date: string
  start?: number
  topics: Topic[]
  onClose: () => void
  onDetails: (draft: TaskDraft) => void
}

const NATIVE = 'absolute -left-px -top-px h-11 w-[calc(100%+2px)] cursor-pointer appearance-none opacity-0'

function openPicker(event: MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker()
  } catch {
    event.currentTarget.focus()
  }
}

interface ChipProps {
  icon?: LucideIcon
  text: string
  active: boolean
  children: ReactNode
  action?: ReactNode
}

function PickerChip({ icon: Icon, text, active, children, action }: ChipProps) {
  return (
    <span
      className={cn(
        'relative inline-flex h-11 min-w-0 items-center gap-1 rounded-xl border px-1.5 text-secondary focus-within:ring-2 focus-within:ring-accent',
        active ? 'border-bright bg-tint font-semibold text-ink' : 'border-hairline bg-surface font-medium text-ink2',
      )}
    >
      {Icon && <Icon size={16} className={cn('shrink-0', active && 'text-accent')} aria-hidden />}
      <span className="max-w-[140px] truncate">{text}</span>
      {children}
      {action}
    </span>
  )
}

export function QuickAdd({ date, start, topics, onClose, onDetails }: QuickAddProps) {
  const { draft, change, dirty, restored, reset, forget } = useTaskDraft(null, date, start)
  const { errors, submit, busy } = useSaveTask(null, draft, () => {
    forget()
    onClose()
  })
  const guard = useDirtyGuard(dirty, onClose, forget)
  const options = topicOptions(topics.filter((topic) => !topic.is_archived || topic.id === draft.topicId))
  const topic = topics.find((t) => t.id === draft.topicId)
  const timed = draft.type === 'event'
  const pickTime = (event: ChangeEvent<HTMLInputElement>) => {
    const time = event.target.value
    change(time ? { ...draftWithType(draft, 'event'), time } : draftWithType(draft, 'todo'))
  }

  return (
    <Overlay align="bottom" label="Новая задача" onDismiss={guard.requestClose} testid="task-editor">
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex max-h-[88dvh] w-full animate-sheet-in flex-col gap-2 overflow-y-auto rounded-t-3xl bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-float"
      >
        {restored && (
          <Notice tone="info" inline actionLabel="Сбросить" onAction={reset} testid="draft-restored">
            Черновик восстановлен
          </Notice>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <input
            value={draft.title}
            autoFocus
            aria-label="Название"
            aria-invalid={!!errors.title}
            placeholder="Что нужно сделать"
            data-testid="task-title"
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent px-1 py-3 text-title text-ink outline-none placeholder:text-muted"
            onChange={(event) => change({ title: event.target.value })}
          />
          <IconButton icon={X} label="Закрыть" onClick={guard.requestClose} data-testid="page-close" />
        </div>
        {errors.title && (
          <p role="alert" className="px-1 text-secondary text-danger">
            {errors.title}
          </p>
        )}
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <PickerChip icon={Calendar} text={relativeDay(draft.date || date)} active>
            <input type="date" value={draft.date} aria-label="Дата" data-testid="task-date" className={NATIVE} onClick={openPicker} onChange={(event) => change({ date: event.target.value })} />
          </PickerChip>
          <PickerChip
            icon={timed ? undefined : Clock}
            text={timed ? draft.time : 'Время'}
            active={timed}
            action={
              timed && (
                <button type="button" aria-label="Убрать время" className="relative z-10 -mx-1.5 flex h-11 w-11 items-center justify-center" onClick={() => change(draftWithType(draft, 'todo'))}>
                  <X size={16} aria-hidden />
                </button>
              )
            }
          >
            <input type="time" value={timed ? draft.time : ''} aria-label="Время" data-testid="task-time" className={NATIVE} onClick={openPicker} onChange={pickTime} />
          </PickerChip>
          <PickerChip icon={Repeat} text={draft.kind === 'once' ? 'Повтор' : KIND_LABELS[draft.kind]} active={draft.kind !== 'once'}>
            <select value={draft.kind} aria-label="Повтор" data-testid="task-kind" className={NATIVE} onChange={(event) => change({ kind: event.target.value as RecurrenceKind })}>
              <RecurrenceOptions />
            </select>
          </PickerChip>
          <PickerChip icon={Tag} text={topic?.name ?? 'Тема'} active={!!topic}>
            <select value={draft.topicId} aria-label="Тема" data-testid="task-topic" className={NATIVE} onChange={(event) => change({ topicId: event.target.value })}>
              <option value="">Без темы</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </PickerChip>
        </div>
        {draft.type === 'goal' && <p className="px-1 text-secondary text-muted">Цель по времени: {duration(draft.effort)}</p>}
        <div className="shrink-0 space-y-3 empty:hidden">
          <RecurrenceDetails draft={draft} errors={errors} change={change} />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2 pt-1">
          <Button variant="text" onClick={() => onDetails(draft)} data-testid="task-details">
            Подробнее
          </Button>
          <Button type="submit" variant="primary" disabled={busy} data-testid="task-save" className="px-6">
            Добавить
          </Button>
        </div>
      </form>
      {guard.dialog}
    </Overlay>
  )
}
