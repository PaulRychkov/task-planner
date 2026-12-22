import { useState } from 'react'
import { Tick } from '../../../components/wellness/blocks'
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
    <Sheet
      title={`Упражнения: ${group}`}
      onClose={onClose}
      size="form"
      testid="add-exercise-sheet"
      footer={
        <form
          className="flex items-end gap-2"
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
      }
    >
      {known && known.exercises.length > 0 && (
        <>
          <p className="px-4 pb-2 pt-1 text-secondary text-muted md:px-6">Отметьте то, что делали. Подходы и веса зададите в тренировке.</p>
          <List flush>
            {known.exercises.map((e) => {
              const on = chosen.has(e.name.toLowerCase())
              return (
                <Row
                  key={e.name}
                  testid="exercise-option"
                  title={e.name}
                  secondary={weights && e.last && e.last.weight > 0 ? `${num(e.last.weight, 1)} кг × ${e.last.reps}` : undefined}
                  leading={<Tick on={on} />}
                  selected={on}
                  onPress={() => onToggle(e.name)}
                  pressLabel={`${e.name}${on ? ': выбрано' : ''}`}
                />
              )
            })}
          </List>
        </>
      )}
    </Sheet>
  )
}
