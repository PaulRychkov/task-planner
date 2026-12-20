import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { setsText } from '../../../wellness'
import type { DoneExercise, ExerciseGroup, PlannedGroup } from '../../../wellness'
import { Button, Menu, Stepper, StepRow, cn } from '../../../ui'
import { AddExerciseSheet } from './AddExerciseSheet'
import { ExerciseBlock } from './ExerciseBlock'
import { countedSets, groupFromPlan, withExercises, type EditGroup } from './workoutDraft'

interface GroupSectionProps {
  group: EditGroup
  position: number
  known?: ExerciseGroup
  plan?: PlannedGroup
  weights: boolean
  first: boolean
  last: boolean
  defaultOpen: boolean
  onChange: (group: EditGroup) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

const DEFAULT_SETS = 3
const NEW_EXERCISE_SETS = 4

function summary(group: EditGroup, counted: number): string {
  if (group.skipped) return 'пропущена'
  const sets = Math.max(group.sets, counted)
  const planned = group.planned_sets
  return planned && planned !== sets ? `${setsText(sets)}, по плану ${planned}` : setsText(sets)
}

export function GroupSection({ group, position, known, plan, weights, first, last, defaultOpen, onChange, onMove, onRemove }: GroupSectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [adding, setAdding] = useState(false)
  const counted = countedSets(group)
  const names = new Set(group.exercises.map((e) => e.name.toLowerCase()))
  const lastOf = (name: string) => known?.exercises.find((e) => e.name === name)?.last

  const add = (name: string) => {
    const previous = lastOf(name)
    const left = Math.max(1, (group.planned_sets || group.sets || DEFAULT_SETS) - counted)
    const exercise: DoneExercise = {
      name,
      sets: previous?.sets || Math.min(left, NEW_EXERCISE_SETS),
      weight: previous?.weight ?? 0,
      reps: previous?.reps ?? 0,
    }
    onChange(withExercises(group, [...group.exercises, exercise]))
  }
  const toggle = (name: string) => {
    if (names.has(name.toLowerCase())) onChange(withExercises(group, group.exercises.filter((e) => e.name.toLowerCase() !== name.toLowerCase())))
    else add(name)
  }
  const setSkipped = (skipped: boolean) =>
    onChange({ ...group, skipped, sets: skipped ? 0 : group.planned_sets || DEFAULT_SETS })

  return (
    <li data-testid="group-card" className="relative border-b border-hairline last:border-b-0">
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={cn('flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left', group.skipped && 'text-muted')}
        >
          <span
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-secondary font-semibold tabular-nums',
              group.skipped ? 'bg-fill text-ink2' : 'bg-tint text-ink',
            )}
          >
            {group.skipped ? '–' : position}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-body font-medium">{group.name}</span>
            <span className="block truncate text-secondary text-muted">{summary(group, counted)}</span>
          </span>
          <ChevronDown size={20} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        <Menu
          label={`Действия: ${group.name}`}
          title={group.name}
          items={[
            { key: 'up', label: 'Сделать раньше', icon: ArrowUp, disabled: first, onSelect: () => onMove(-1) },
            { key: 'down', label: 'Сделать позже', icon: ArrowDown, disabled: last, onSelect: () => onMove(1) },
            { key: 'skip', label: group.skipped ? 'Вернуть в тренировку' : 'Не делал', onSelect: () => setSkipped(!group.skipped) },
            { key: 'remove', label: 'Убрать группу', icon: Trash2, danger: true, onSelect: onRemove },
          ]}
        />
      </div>
      {open && !group.skipped && (
        <div className="px-4 pb-4">
          {counted === 0 && (
            <StepRow label="Подходы">
              <Stepper value={group.sets} max={40} label={`${group.name}, подходы`} onChange={(sets) => onChange({ ...group, sets })} />
            </StepRow>
          )}
          {group.exercises.map((exercise, index) => (
            <ExerciseBlock
              key={`${exercise.name}-${index}`}
              exercise={exercise}
              weights={weights}
              last={lastOf(exercise.name)}
              onChange={(next) => onChange(withExercises(group, group.exercises.map((x, i) => (i === index ? next : x))))}
              onRemove={() => onChange(withExercises(group, group.exercises.filter((_, i) => i !== index)))}
            />
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button variant="tonal" icon={Plus} onClick={() => setAdding(true)} data-testid="exercise-add">
              Упражнение
            </Button>
            {plan && (
              <Button variant="text" onClick={() => onChange({ ...groupFromPlan(plan, group.order), uid: group.uid })} data-testid="group-as-planned">
                Как по плану
              </Button>
            )}
          </div>
        </div>
      )}
      {open && group.skipped && (
        <div className="px-4 pb-4">
          <Button variant="tonal" onClick={() => setSkipped(false)}>
            Вернуть в тренировку
          </Button>
        </div>
      )}
      {adding && (
        <AddExerciseSheet
          group={group.name}
          known={known}
          chosen={names}
          weights={weights}
          onToggle={toggle}
          onAddOwn={add}
          onClose={() => setAdding(false)}
        />
      )}
    </li>
  )
}
