import { useState } from 'react'
import { Check } from 'lucide-react'
import { num } from '../../../wellness'
import type { ExerciseGroup } from '../../../wellness'
import { Button, Field, List, Row, Sheet, TextInput } from '../../../ui'

interface AddExerciseSheetProps {
  group: string
  known?: ExerciseGroup
  chosen: Set<string>
  weights: boolean
  onToggle: (name: string) => void
  onAddOwn: (name: string) => void
  onClose: () => void
}

export function AddExerciseSheet({ group, known, chosen, weights, onToggle, onAddOwn, onClose }: AddExerciseSheetProps) {
  const [own, setOwn] = useState('')
  const submit = () => {
    const name = own.trim()
    if (name && !chosen.has(name.toLowerCase())) onAddOwn(name)
    setOwn('')
  }
  return (
    <Sheet title={`Упражнения: ${group}`} onClose={onClose} size="form" testid="add-exercise-sheet">
      {known && known.exercises.length > 0 && (
        <List className="border-x-0 md:rounded-none md:border-x-0">
          {known.exercises.map((e) => {
            const on = chosen.has(e.name.toLowerCase())
            return (
              <Row
                key={e.name}
                testid="exercise-option"
                title={e.name}
                secondary={weights && e.last && e.last.weight > 0 ? `${num(e.last.weight, 1)} кг × ${e.last.reps}` : undefined}
                leading={on ? <Check size={20} className="text-accent" aria-hidden /> : <span className="w-5" aria-hidden />}
                selected={on}
                onPress={() => onToggle(e.name)}
                pressLabel={`${e.name}${on ? ': выбрано' : ''}`}
              />
            )
          })}
        </List>
      )}
      <form
        className="flex items-end gap-2 px-4 py-4 md:px-6"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <Field label="Своё упражнение" className="min-w-0 flex-1">
          {(id) => <TextInput id={id} value={own} placeholder="Своё упражнение" onChange={(event) => setOwn(event.target.value)} />}
        </Field>
        <Button type="submit" variant="tonal" className="shrink-0">
          Добавить
        </Button>
      </form>
    </Sheet>
  )
}
