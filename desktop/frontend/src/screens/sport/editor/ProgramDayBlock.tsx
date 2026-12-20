import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react'
import { WEEKDAYS_SHORT } from '../../../lib/dates'
import { setsText } from '../../../wellness'
import { Button, Field, List, Menu, Row, Select, TextInput } from '../../../ui'
import type { ProgramDayDraft } from './programDraft'

interface ProgramDayBlockProps {
  day: ProgramDayDraft
  index: number
  count: number
  byWeekday: boolean
  onChange: (day: ProgramDayDraft) => void
  onMove: (direction: -1 | 1) => void
  onDuplicate: () => void
  onRemove: () => void
  onOpenGroup: (uid: number) => void
  onAddGroup: () => void
}

export function ProgramDayBlock({ day, index, count, byWeekday, onChange, onMove, onDuplicate, onRemove, onOpenGroup, onAddGroup }: ProgramDayBlockProps) {
  return (
    <section data-testid="program-day" className="mt-6 first:mt-0">
      <div className="flex items-end gap-1">
        <Field label={`День ${index + 1}`} className="min-w-0 flex-1">
          {(id) => <TextInput id={id} value={day.title} data-testid="program-day-title" onChange={(event) => onChange({ ...day, title: event.target.value })} />}
        </Field>
        <Menu
          label={`Действия: день ${index + 1}`}
          title={day.title || `День ${index + 1}`}
          items={[
            { key: 'up', label: 'Сделать раньше', icon: ArrowUp, disabled: index === 0, onSelect: () => onMove(-1) },
            { key: 'down', label: 'Сделать позже', icon: ArrowDown, disabled: index === count - 1, onSelect: () => onMove(1) },
            { key: 'copy', label: 'Дублировать день', icon: Copy, onSelect: onDuplicate },
            { key: 'remove', label: 'Убрать день', icon: Trash2, danger: true, onSelect: onRemove },
          ]}
        />
      </div>
      {byWeekday && (
        <Field label="День недели" className="mt-3">
          {(id) => (
            <Select id={id} value={day.weekday ?? 0} onChange={(event) => onChange({ ...day, weekday: Number(event.target.value) || undefined })}>
              <option value={0}>Не выбран</option>
              {WEEKDAYS_SHORT.map((w, i) => (
                <option key={w} value={i + 1}>
                  {w}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      {day.groups.length > 0 && (
        <List className="-mx-4 mt-3 md:mx-0">
          {day.groups.map((g) => (
            <Row
              key={g.uid}
              testid="program-group"
              title={g.name}
              secondary={g.exercises.length > 0 ? g.exercises.map((e) => e.name).join(', ') : 'упражнения не заданы'}
              value={setsText(g.sets)}
              chevron
              onPress={() => onOpenGroup(g.uid)}
            />
          ))}
        </List>
      )}
      <Button variant="tonal" icon={Plus} className="mt-3" onClick={onAddGroup} data-testid="program-group-add">
        Группа мышц
      </Button>
    </section>
  )
}
