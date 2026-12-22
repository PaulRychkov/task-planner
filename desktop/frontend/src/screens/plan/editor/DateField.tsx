import { Field, TextInput } from '../../../ui'
import type { DraftErrors, TaskDraft } from './taskDraft'

interface DateFieldProps {
  draft: TaskDraft
  errors: DraftErrors
  change: (patch: Partial<TaskDraft>) => void
}

export function DateField({ draft, errors, change }: DateFieldProps) {
  return (
    <Field label={draft.kind === 'once' ? 'Дата' : 'Начиная с'} error={errors.date}>
      {(id) => (
        <TextInput id={id} type="date" value={draft.date} invalid={!!errors.date} data-testid="task-date" onChange={(event) => change({ date: event.target.value })} />
      )}
    </Field>
  )
}
