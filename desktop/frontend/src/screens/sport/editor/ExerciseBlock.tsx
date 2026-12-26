import { Plus, X } from 'lucide-react'
import { dateLabel } from '../../../lib/dates'
import type { DoneExercise, LastResult, WorkoutSet } from '../../../wellness'
import { Button, IconButton } from '../../../ui'
import { exerciseLine, isWorking, lastFigures } from '../sportData'
import { CompactStepper } from './CompactStepper'

interface ExerciseBlockProps {
  exercise: DoneExercise
  weights: boolean
  last?: LastResult
  onChange: (exercise: DoneExercise) => void
  onRemove: () => void
}

function Caption({ children }: { children: string }) {
  return <span className="mb-1 block text-caption text-muted">{children}</span>
}

export function ExerciseBlock({ exercise, weights, last, onChange, onRemove }: ExerciseBlockProps) {
  const bySet = exercise.by_set ?? []
  const detailed = bySet.length > 0
  const name = exercise.name

  const marked = bySet.some((s) => s.kind)
  const canTakeLast = !detailed || bySet.some(isWorking)

  const toggleDetail = () => {
    if (detailed) {
      const listed = bySet.length > 1 ? bySet.length : 0
      onChange({ ...exercise, sets: Math.max(exercise.sets, listed), by_set: undefined })
      return
    }
    const sets = Array.from({ length: Math.max(1, exercise.sets) }, () => ({ weight: exercise.weight ?? 0, reps: exercise.reps ?? 0 }))
    onChange({ ...exercise, by_set: sets })
  }
  const patchSet = (index: number, patch: Partial<WorkoutSet>) =>
    onChange({ ...exercise, by_set: bySet.map((s, i) => (i === index ? { ...s, ...patch } : s)) })
  const removeLastSet = () => {
    const sets = exercise.sets > bySet.length ? exercise.sets : bySet.length - 1
    onChange({ ...exercise, sets, by_set: bySet.slice(0, -1) })
  }
  const addSet = () => {
    const { weight, reps } = bySet[bySet.length - 1]
    const completed = exercise.sets > bySet.length && bySet.length + 1 >= exercise.sets
    onChange({ ...exercise, by_set: [...bySet, { weight, reps }], partial: completed ? undefined : exercise.partial })
  }
  const asLast = () => {
    if (!last) return
    const { weight } = last
    if (detailed) onChange({ ...exercise, by_set: bySet.map((s) => (isWorking(s) ? { ...s, weight, reps: last.reps || s.reps } : s)) })
    else onChange({ ...exercise, weight, reps: last.reps || exercise.reps })
  }

  return (
    <div data-testid="exercise-row" className="border-t border-hairline pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <h4 className="min-w-0 flex-1 break-words text-body font-semibold">{name}</h4>
        <IconButton icon={X} label="Убрать упражнение" onClick={onRemove} className="-mr-2" />
      </div>
      {(marked || exercise.partial) && (
        <p data-testid="exercise-summary" className="break-words text-secondary text-ink2">
          {exerciseLine(exercise, weights)}
        </p>
      )}
      {exercise.note && (
        <p data-testid="exercise-note" className="break-words text-caption text-muted">
          {exercise.note}
        </p>
      )}
      {weights && last && last.weight > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p data-testid="exercise-last" className="min-w-0 text-secondary text-muted">
            В прошлый раз {lastFigures(last)}, {dateLabel(last.date)}
          </p>
          {canTakeLast && (
            <Button variant="text" className="-mr-3 shrink-0" onClick={asLast}>
              Как в прошлый раз
            </Button>
          )}
        </div>
      )}
      {!detailed && (
        <>
          <div className="mt-1 flex items-center justify-between gap-3">
            <span className="text-body text-ink">Подходы</span>
            <CompactStepper value={exercise.sets} max={40} label={`${name}, подходы`} className="w-36" onChange={(sets) => onChange({ ...exercise, sets })} />
          </div>
          {weights && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <Caption>Вес, кг</Caption>
                <CompactStepper
                  value={exercise.weight ?? 0}
                  step={2.5}
                  max={999}
                  label={`${name}, вес`}
                  className="w-full"
                  onChange={(weight) => onChange({ ...exercise, weight })}
                />
              </div>
              <div className="min-w-0">
                <Caption>Повторы</Caption>
                <CompactStepper value={exercise.reps ?? 0} max={200} label={`${name}, повторы`} className="w-full" onChange={(reps) => onChange({ ...exercise, reps })} />
              </div>
            </div>
          )}
        </>
      )}
      {detailed && (
        <div className="mt-1">
          <div className="flex gap-2">
            <span className="w-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 text-caption text-muted">Вес, кг</span>
            <span className="min-w-0 flex-1 text-caption text-muted">Повторы</span>
          </div>
          <div className="space-y-2 pt-1">
            {bySet.map((s, i) => (
              <div key={i} data-testid="set-row" className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-center text-secondary tabular-nums text-muted">{i + 1}</span>
                <CompactStepper value={s.weight} step={2.5} label={`Подход ${i + 1}, вес`} className="min-w-0 flex-1" onChange={(weight) => patchSet(i, { weight })} />
                <CompactStepper value={s.reps} max={200} label={`Подход ${i + 1}, повторы`} className="min-w-0 flex-1" onChange={(reps) => patchSet(i, { reps })} />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button variant="tonal" icon={Plus} onClick={addSet}>
              Добавить подход
            </Button>
            {bySet.length > 1 && (
              <Button variant="text" onClick={removeLastSet}>
                Убрать последний
              </Button>
            )}
          </div>
        </div>
      )}
      {weights && !marked && (
        <Button variant="text" className="-ml-4 mt-1" onClick={toggleDetail}>
          {detailed ? 'Одним средним весом' : 'Вес для каждого подхода'}
        </Button>
      )}
    </div>
  )
}
