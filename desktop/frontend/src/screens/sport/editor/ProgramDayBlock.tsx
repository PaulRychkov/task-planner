import { useLayoutEffect, useRef } from 'react'
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react'
import { WEEKDAYS_SHORT } from '../../../lib/dates'
import { setsText } from '../../../wellness'
import { Button, Field, Menu, Row, Select, cn, inputClass } from '../../../ui'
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

function DayTitle({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const field = ref.current
    if (!field) return
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      value={value}
      data-testid="program-day-title"
      className={cn(inputClass, 'resize-none overflow-hidden border border-muted py-2')}
      onChange={(event) => onChange(event.target.value.replace(/\n/g, ' '))}
      onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
    />
  )
}

export function ProgramDayBlock({ day, index, count, byWeekday, onChange, onMove, onDuplicate, onRemove, onOpenGroup, onAddGroup }: ProgramDayBlockProps) {
  const sets = day.groups.reduce((n, g) => n + g.sets, 0)
  return (
    <section data-testid="program-day" className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none p-4 md:rounded-xl">
      <div className="flex items-start gap-1">
        <Field label={`День ${index + 1}`} className="min-w-0 flex-1">
          {(id) => <DayTitle id={id} value={day.title} onChange={(title) => onChange({ ...day, title })} />}
        </Field>
        <div className="-mr-2 mt-6">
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
        <ul className="-mx-4 mt-3 border-t border-hairline">
          {day.groups.map((g) => (
            <Row
              key={g.uid}
              testid="program-group"
              title={g.name}
              secondary={g.exercises.length > 0 ? g.exercises.map((e) => e.name).join(', ') : undefined}
              value={setsText(g.sets)}
              wrap
              chevron
              onPress={() => onOpenGroup(g.uid)}
            />
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Button variant="tonal" icon={Plus} onClick={onAddGroup} data-testid="program-group-add">
          Группа мышц
        </Button>
        {sets > 0 && <span className="text-secondary tabular-nums text-muted">Всего {setsText(sets)}</span>}
      </div>
    </section>
  )
}
