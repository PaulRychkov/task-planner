import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react'
import type { DoneExercise, ExerciseGroup, PlannedGroup } from '../../../wellness'
import { Button, Menu, cn } from '../../../ui'
import { isOpenEnded, listedSets, setsSummary, UNLISTED, warmupSets, workingSets } from '../sportData'
import { AddExerciseSheet } from './AddExerciseSheet'
import { CompactStepper } from './CompactStepper'
import { ExerciseBlock } from './ExerciseBlock'
import { groupFromPlan, withExercises, type EditGroup } from './workoutDraft'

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

const NEW_EXERCISE_SETS = 4

function summary(group: EditGroup): string {
  if (group.skipped) return 'пропущена'
  const warmups = warmupSets(group.exercises)
  const onlyWarmups = warmups > 0 && !isOpenEnded(group)
  const planned = group.planned_sets
  const parts = [
    setsSummary([group]) || (onlyWarmups ? '' : 'число подходов не записано'),
    warmups > 0 ? `разминочных ${warmups}` : '',
    planned && planned !== workingSets(group) ? `по плану ${planned}` : '',
  ]
  return parts.filter(Boolean).join(', ')
}

export function GroupSection({ group, position, known, plan, weights, first, last, defaultOpen, onChange, onMove, onRemove }: GroupSectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [adding, setAdding] = useState(false)
  const counted = listedSets(group.exercises)
  const unlisted = group.partial && !group.exercises.some((e) => e.partial)
  const names = new Set(group.exercises.map((e) => e.name.toLowerCase()))
  const lastOf = (name: string) => known?.exercises.find((e) => e.name === name)?.last

  const add = (name: string) => {
    const previous = lastOf(name)
    const left = Math.max(0, (group.planned_sets || group.sets) - counted)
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
  const setSkipped = (skipped: boolean) => {
    if (!skipped) setOpen(true)
    onChange({ ...group, skipped, sets: skipped ? 0 : (group.planned_sets ?? 0) })
  }

  const menu = (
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
  )

  return (
    <li data-testid="group-card" className={cn('rounded-2xl border border-hairline md:rounded-xl', group.skipped ? 'bg-fill' : 'bg-surface')}>
      <div className="flex items-center">
        {group.skipped ? (
          <>
            <span className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-muted">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-secondary font-semibold text-ink2">–</span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-body font-medium">{group.name}</span>
                <span className="block truncate text-secondary">пропущена</span>
                {group.note && <span className="block break-words text-caption">{group.note}</span>}
              </span>
            </span>
            <Button variant="text" className="shrink-0" onClick={() => setSkipped(false)} data-testid="group-restore">
              Вернуть
            </Button>
          </>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-l-2xl py-2 pl-4 text-left md:rounded-l-xl"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint text-secondary font-semibold tabular-nums text-ink">{position}</span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body font-semibold">{group.name}</span>
              <span className="block break-words text-secondary text-muted">{summary(group)}</span>
              {unlisted && <span className="block break-words text-caption text-muted">{UNLISTED}</span>}
              {group.note && <span className="block break-words text-caption text-muted">{group.note}</span>}
            </span>
            <ChevronDown size={20} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
        )}
        {menu}
      </div>
      {open && !group.skipped && (
        <div className="space-y-3 border-t border-hairline px-3 py-3 md:px-4">
          {(counted === 0 || counted < group.sets) && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-body text-ink">{counted === 0 ? 'Подходы' : 'Всего подходов'}</span>
              <CompactStepper value={group.sets} max={40} label={`${group.name}, подходы`} className="w-36" onChange={(sets) => onChange({ ...group, sets })} />
            </div>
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
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="tonal" icon={Plus} onClick={() => setAdding(true)} data-testid="exercise-add">
              Упражнение
            </Button>
            {plan && (
              <Button variant="text" onClick={() => onChange({ ...groupFromPlan(plan, group.order), uid: group.uid, note: group.note })} data-testid="group-as-planned">
                Как по плану
              </Button>
            )}
          </div>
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
