import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { round } from '../../../components/wellness/blocks'
import { Button, IconButton, NumberInput, Stepper, TextInput, cn, inputClass } from '../../../ui'
import { macroFine } from '../nutritionText'
import { scale, withNutrient, type EditItem } from './mealDraft'

const COMPOSITION: { key: string; title: string; unit: string }[] = [
  { key: 'protein', title: 'белки', unit: 'г' },
  { key: 'fat', title: 'жиры', unit: 'г' },
  { key: 'carbs', title: 'углеводы', unit: 'г' },
  { key: 'fiber', title: 'клетчатка', unit: 'г' },
  { key: 'salt', title: 'соль', unit: 'г' },
]

const GRAM_STEP = 10
const GRAM_MAX = 5000
const numberClass = cn(inputClass, 'border border-muted py-2 text-right tabular-nums')
const kcalClass =
  'min-h-control w-20 rounded-xl border border-muted bg-surface px-3 py-2 text-right text-body tabular-nums text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 md:min-h-control-md'

const shown = (value: number | undefined, digits: number): number | undefined => (value === undefined ? undefined : round(value, digits))

interface ItemFieldsProps {
  item: EditItem
  onChange: (next: EditItem) => void
  onRemove: () => void
}

export function ItemFields({ item, onChange, onRemove }: ItemFieldsProps) {
  const [open, setOpen] = useState(false)
  return (
    <li data-testid="meal-item" className="relative px-4 py-3 after:absolute after:bottom-0 after:left-4 after:right-0 after:h-px after:bg-hairline last:after:hidden">
      <div className="flex items-center gap-1">
        <TextInput
          aria-label="Продукт"
          placeholder="Продукт"
          value={item.name}
          onChange={(event) => onChange({ ...item, name: event.target.value })}
        />
        <IconButton icon={Trash2} label="Убрать продукт" onClick={onRemove} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Stepper value={item.grams} step={GRAM_STEP} max={GRAM_MAX} suffix="г" label="Масса" onChange={(grams) => onChange(scale(item, grams))} />
        <span className="flex items-center gap-2">
          <NumberInput
            label="ккал"
            className={kcalClass}
            value={shown(item.nutrients.kcal, 0)}
            onChange={(v) => onChange(withNutrient(item, 'kcal', v))}
          />
          <span className="text-body text-muted">ккал</span>
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        {!open && (
          <p data-testid="item-macros" className="min-w-0 text-secondary text-muted">
            {macroFine(item.nutrients)}
          </p>
        )}
        <Button variant="text" className="-mr-4 ml-auto shrink-0" aria-expanded={open} data-testid="item-composition" onClick={() => setOpen(!open)}>
          {open ? 'Скрыть состав' : 'Состав'}
        </Button>
      </div>
      {open && (
        <div className="mt-1 grid grid-cols-2 gap-3 min-[420px]:grid-cols-3">
          {COMPOSITION.map((field) => (
            <div key={field.key}>
              <span className="mb-1 block text-secondary text-ink">
                {field.title}, {field.unit}
              </span>
              <NumberInput
                label={field.title}
                className={numberClass}
                value={shown(item.nutrients[field.key], 1)}
                onChange={(v) => onChange(withNutrient(item, field.key, v))}
              />
            </div>
          ))}
        </div>
      )}
    </li>
  )
}
