import { WEEKDAYS_SHORT } from '../../../lib/dates'
import { KIND_LABELS, KIND_ORDER, SR_PRESETS } from '../../../lib/recurrence'
import type { RecurrenceKind } from '../../../types'
import { Field, Select, Stepper, TextInput, cn } from '../../../ui'
import { CUSTOM_SCHEME, intervalsOf, type DraftErrors, type TaskDraft } from './taskDraft'

interface RecurrenceFieldsProps {
  draft: TaskDraft
  errors: DraftErrors
  change: (patch: Partial<TaskDraft>) => void
}

function WeekdayToggles({ draft, error, change }: { draft: TaskDraft; error?: string; change: RecurrenceFieldsProps['change'] }) {
  const toggle = (day: number) =>
    change({ weekdays: draft.weekdays.includes(day) ? draft.weekdays.filter((d) => d !== day) : [...draft.weekdays, day] })
  return (
    <Field label="Дни недели" error={error}>
      {() => (
        <div className="flex" role="group" aria-label="Дни недели">
          {WEEKDAYS_SHORT.map((label, index) => {
            const on = draft.weekdays.includes(index + 1)
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                data-testid={`weekday-${index + 1}`}
                onClick={() => toggle(index + 1)}
                className="flex min-h-control flex-1 items-center justify-center md:min-h-control-md"
              >
                <span
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-xl text-secondary transition-colors md:h-9 md:w-9',
                    on ? 'bg-accent font-semibold text-white' : 'bg-fill font-medium text-ink2',
                  )}
                >
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </Field>
  )
}

function SchemeFields({ draft, error, change }: { draft: TaskDraft; error?: string; change: RecurrenceFieldsProps['change'] }) {
  return (
    <>
      <Field label="Схема повторения" hint="Через сколько дней после начала напомнить снова">
        {(id) => (
          <Select id={id} value={draft.scheme} onChange={(event) => change({ scheme: Number(event.target.value) })} data-testid="task-scheme">
            {SR_PRESETS.map((preset, index) => (
              <option key={preset.label} value={index}>
                {preset.label}
              </option>
            ))}
            <option value={CUSTOM_SCHEME}>Свой набор дней</option>
          </Select>
        )}
      </Field>
      {draft.scheme === CUSTOM_SCHEME && (
        <Field label="Дни через запятую" error={error} hint={`Получится: ${intervalsOf(draft).join(', ') || 'пока ничего'}`}>
          {(id) => (
            <TextInput
              id={id}
              value={draft.customScheme}
              invalid={!!error}
              placeholder="0, 1, 3, 7, 14"
              onChange={(event) => change({ customScheme: event.target.value })}
            />
          )}
        </Field>
      )}
    </>
  )
}

export function RecurrenceOptions() {
  return KIND_ORDER.map((item) => (
    <option key={item} value={item}>
      {KIND_LABELS[item]}
    </option>
  ))
}

export function RecurrenceDetails({ draft, errors, change }: RecurrenceFieldsProps) {
  const { kind } = draft
  return (
    <>
      {kind === 'days_of_week' && <WeekdayToggles draft={draft} error={errors.weekdays} change={change} />}
      {(kind === 'every_n_days' || kind === 'every_n_weeks') && (
        <Field label={kind === 'every_n_days' ? 'Каждые сколько дней' : 'Каждые сколько недель'}>
          {() => <Stepper value={draft.every} min={1} max={365} onChange={(every) => change({ every })} label="Интервал" testid="task-every" />}
        </Field>
      )}
      {kind === 'monthly' && (
        <Field label="Число месяца" error={errors.dayOfMonth} hint="Если пусто, берётся число из даты начала">
          {(id) => (
            <TextInput
              id={id}
              inputMode="numeric"
              value={draft.dayOfMonth}
              invalid={!!errors.dayOfMonth}
              placeholder="Например, 15"
              onChange={(event) => change({ dayOfMonth: event.target.value.replace(/\D/g, '').slice(0, 2) })}
            />
          )}
        </Field>
      )}
      {kind === 'spaced_repetition' && <SchemeFields draft={draft} error={errors.scheme} change={change} />}
    </>
  )
}

export function RecurrenceFields({ draft, errors, change }: RecurrenceFieldsProps) {
  return (
    <div className="space-y-4">
      <Field label="Повтор">
        {(id) => (
          <Select id={id} value={draft.kind} onChange={(event) => change({ kind: event.target.value as RecurrenceKind })} data-testid="task-kind">
            <RecurrenceOptions />
          </Select>
        )}
      </Field>
      <RecurrenceDetails draft={draft} errors={errors} change={change} />
    </div>
  )
}
