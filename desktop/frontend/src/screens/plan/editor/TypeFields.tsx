import { Field, Segmented, Stepper, TextInput } from '../../../ui'
import { GOAL_MIN_MINUTES, draftWithType, type DraftErrors, type TaskDraft, type TaskType } from './taskDraft'

interface TypeFieldsProps {
  draft: TaskDraft
  errors: DraftErrors
  change: (patch: Partial<TaskDraft>) => void
}

const TYPES: { value: TaskType; label: string; testid: string }[] = [
  { value: 'todo', label: 'Дело', testid: 'type-todo' },
  { value: 'goal', label: 'Цель по времени', testid: 'type-goal' },
  { value: 'event', label: 'Событие', testid: 'type-event' },
]

const HINTS: Record<TaskType, string> = {
  todo: 'Одно действие: сделал и отметил.',
  goal: 'Сколько минут уделить. Закрывается набранным временем, без галочки.',
  event: 'Блок расписания с точным временем.',
}

export function TypeFields({ draft, errors, change }: TypeFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-secondary font-medium text-ink">Что это</p>
        <Segmented value={draft.type} options={TYPES} label="Что это" onChange={(type) => change(draftWithType(draft, type))} />
        <p className="mt-1.5 text-secondary text-muted" data-testid="type-hint">
          {HINTS[draft.type]}
        </p>
      </div>
      {draft.type === 'goal' && (
        <Field label="Сколько минут нужно">
          {() => (
            <Stepper
              value={draft.effort}
              step={5}
              min={GOAL_MIN_MINUTES}
              max={1440}
              suffix="мин"
              label="Сколько минут нужно"
              testid="task-effort"
              onChange={(effort) => change({ effort })}
            />
          )}
        </Field>
      )}
      {draft.type === 'event' && (
        <div className="grid gap-4 md:grid-cols-2 md:gap-3">
          <Field label="Во сколько" error={errors.time}>
            {(id) => (
              <TextInput id={id} type="time" value={draft.time} invalid={!!errors.time} data-testid="task-time" onChange={(event) => change({ time: event.target.value })} />
            )}
          </Field>
          <Field label="Сколько длится">
            {() => (
              <Stepper value={draft.duration} step={15} max={720} suffix="мин" label="Длительность в минутах" testid="task-duration" onChange={(duration) => change({ duration })} />
            )}
          </Field>
        </div>
      )}
    </div>
  )
}
