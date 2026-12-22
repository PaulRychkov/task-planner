import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { Tick } from '../../../components/wellness/blocks'
import type { ExerciseGroup } from '../../../wellness'
import { Button, Field, List, Row, Sheet, Stepper, StepRow, TextInput } from '../../../ui'
import type { ProgramGroupDraft } from './programDraft'

interface ProgramGroupSheetProps {
  group: ProgramGroupDraft
  known?: ExerciseGroup
  first: boolean
  last: boolean
  onChange: (group: ProgramGroupDraft) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  onClose: () => void
}

export function ProgramGroupSheet({ group, known, first, last, onChange, onMove, onRemove, onClose }: ProgramGroupSheetProps) {
  const chosen = new Set(group.exercises.map((e) => e.name.toLowerCase()))
  const toggle = (name: string) => {
    const on = chosen.has(name.toLowerCase())
    onChange({
      ...group,
      exercises: on ? group.exercises.filter((e) => e.name.toLowerCase() !== name.toLowerCase()) : [...group.exercises, { name }],
    })
  }
  const patchExercise = (index: number, patch: { sets?: number; reps?: string }) =>
    onChange({ ...group, exercises: group.exercises.map((e, i) => (i === index ? { ...e, ...patch } : e)) })

  return (
    <Sheet title={group.name} onClose={onClose} size="form" testid="program-group-sheet">
      <div className="px-4 pb-4 md:px-6">
        <StepRow label="Подходов за тренировку">
          <Stepper value={group.sets} max={40} label="Подходов за тренировку" testid="program-group-sets" onChange={(sets) => onChange({ ...group, sets })} />
        </StepRow>
        {known && known.exercises.length > 0 && <p className="mt-3 text-secondary font-medium text-ink">Какие упражнения в этой группе</p>}
        {known && known.exercises.length > 0 && (
          <List className="mt-1">
            {known.exercises.map((e) => {
              const on = chosen.has(e.name.toLowerCase())
              return (
                <Row
                  key={e.name}
                  testid="program-exercise-option"
                  title={e.name}
                  leading={<Tick on={on} />}
                  selected={on}
                  onPress={() => toggle(e.name)}
                  pressLabel={`${e.name}${on ? ': выбрано' : ''}`}
                />
              )
            })}
          </List>
        )}
        {group.exercises.map((e, index) => (
          <div key={`${e.name}-${index}`} className="border-t border-hairline pt-2">
            <p className="break-words text-body font-medium">{e.name}</p>
            <StepRow label="Подходы">
              <Stepper value={e.sets ?? 0} max={40} label={`${e.name}, подходы`} onChange={(sets) => patchExercise(index, { sets })} />
            </StepRow>
            <Field label="Повторы">
              {(id) => <TextInput id={id} value={e.reps ?? ''} placeholder="8–12" onChange={(event) => patchExercise(index, { reps: event.target.value })} />}
            </Field>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2 pt-4">
          <Button variant="tonal" icon={ArrowUp} disabled={first} onClick={() => onMove(-1)}>
            Выше
          </Button>
          <Button variant="tonal" icon={ArrowDown} disabled={last} onClick={() => onMove(1)}>
            Ниже
          </Button>
          <Button
            variant="danger"
            icon={Trash2}
            onClick={() => {
              onRemove()
              onClose()
            }}
            data-testid="program-group-remove"
          >
            Убрать группу
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
