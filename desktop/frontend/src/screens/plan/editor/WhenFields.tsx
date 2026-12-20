import { Field, Segmented, Stepper, TextInput } from '../../../ui'
import type { DraftErrors, TaskDraft, TimeMode } from './taskDraft'

interface WhenFieldsProps {
  draft: TaskDraft
  errors: DraftErrors
  change: (patch: Partial<TaskDraft>) => void
}

const MODES: { value: TimeMode; label: string; testid: string }[] = [
  { value: 'none', label: 'Без времени', testid: 'mode-none' },
  { value: 'timed', label: 'По времени', testid: 'mode-timed' },
  { value: 'allday', label: 'Весь день', testid: 'mode-allday' },
]

export function WhenFields({ draft, errors, change }: WhenFieldsProps) {
  const dateLabel = draft.kind === 'once' ? 'Дата' : 'Начиная с'
  return (
    <div className="space-y-4">
      <Field label={dateLabel} error={errors.date}>
        {(id) => (
          <TextInput id={id} type="date" value={draft.date} invalid={!!errors.date} data-testid="task-date" onChange={(event) => change({ date: event.target.value })} />
        )}
      </Field>
      <div>
        <p className="mb-1 text-secondary font-medium text-ink">Время</p>
        <Segmented value={draft.mode} options={MODES} label="Время" onChange={(mode) => change({ mode })} />
      </div>
      {draft.mode === 'timed' && (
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
