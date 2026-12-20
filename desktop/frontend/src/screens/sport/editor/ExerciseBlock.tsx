import { dateLabel } from '../../../lib/dates'
import { num } from '../../../wellness'
import type { DoneExercise, LastResult, WorkoutSet } from '../../../wellness'
import { Button, Stepper, StepRow } from '../../../ui'

interface ExerciseBlockProps {
  exercise: DoneExercise
  weights: boolean
  last?: LastResult
  onChange: (exercise: DoneExercise) => void
  onRemove: () => void
}

export function ExerciseBlock({ exercise, weights, last, onChange, onRemove }: ExerciseBlockProps) {
  const bySet = exercise.by_set ?? []
  const detailed = bySet.length > 0
  const name = exercise.name

  const toggleDetail = () => {
    if (detailed) {
      onChange({ ...exercise, sets: bySet.length, by_set: undefined })
      return
    }
    const sets = Array.from({ length: Math.max(1, exercise.sets) }, () => ({ weight: exercise.weight ?? 0, reps: exercise.reps ?? 0 }))
    onChange({ ...exercise, by_set: sets })
  }
  const patchSet = (index: number, patch: Partial<WorkoutSet>) =>
    onChange({ ...exercise, by_set: bySet.map((s, i) => (i === index ? { ...s, ...patch } : s)) })
  const removeSet = (index: number) => onChange({ ...exercise, sets: bySet.length - 1, by_set: bySet.filter((_, i) => i !== index) })
  const addSet = () => onChange({ ...exercise, by_set: [...bySet, { ...bySet[bySet.length - 1] }] })
  const asLast = () => {
    if (!last) return
    if (detailed) onChange({ ...exercise, by_set: bySet.map(() => ({ weight: last.weight, reps: last.reps })) })
    else onChange({ ...exercise, weight: last.weight, reps: last.reps })
  }

  return (
    <div data-testid="exercise-row" className="border-t border-hairline pt-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="min-w-0 flex-1 break-words text-body font-medium">{name}</h4>
        <Button variant="text" onClick={onRemove} aria-label="Убрать упражнение">
          Убрать
        </Button>
      </div>
      {weights && last && last.weight > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p data-testid="exercise-last" className="text-secondary text-muted">
            В прошлый раз {num(last.weight, 1)} кг × {last.reps}, {dateLabel(last.date)}
          </p>
          <Button variant="tonal" onClick={asLast}>
            Как в прошлый раз
          </Button>
        </div>
      )}
      {!detailed && (
        <>
          <StepRow label="Подходы">
            <Stepper value={exercise.sets} max={40} label={`${name}, подходы`} onChange={(sets) => onChange({ ...exercise, sets })} />
          </StepRow>
          {weights && (
            <StepRow label="Вес, кг">
              <Stepper value={exercise.weight ?? 0} step={2.5} max={999} label={`${name}, вес`} onChange={(weight) => onChange({ ...exercise, weight })} />
            </StepRow>
          )}
          {weights && (
            <StepRow label="Повторы">
              <Stepper value={exercise.reps ?? 0} max={200} label={`${name}, повторы`} onChange={(reps) => onChange({ ...exercise, reps })} />
            </StepRow>
          )}
        </>
      )}
      {detailed && (
        <>
          <div className="grid grid-cols-2 gap-3 text-secondary text-muted">
            <span>Вес, кг</span>
            <span>Повторы</span>
          </div>
          {bySet.map((s, i) => (
            <div key={i} data-testid="set-row">
              <div className="flex min-h-10 items-center justify-between gap-2">
                <span className="text-secondary text-ink2">Подход {i + 1}</span>
                <Button variant="text" className="min-h-10 py-0" onClick={() => removeSet(i)} aria-label={`Убрать подход ${i + 1}`}>
                  Убрать
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 pb-2">
                <Stepper value={s.weight} step={2.5} label={`Подход ${i + 1}, вес`} onChange={(weight) => patchSet(i, { weight })} />
                <Stepper value={s.reps} max={200} label={`Подход ${i + 1}, повторы`} onChange={(reps) => patchSet(i, { reps })} />
              </div>
            </div>
          ))}
          <Button variant="tonal" onClick={addSet}>
            Добавить подход
          </Button>
        </>
      )}
      {weights && (
        <Button variant="text" onClick={toggleDetail}>
          {detailed ? 'Одним средним весом' : 'Вес для каждого подхода'}
        </Button>
      )}
    </div>
  )
}
