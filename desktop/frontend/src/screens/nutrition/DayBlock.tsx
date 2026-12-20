import { Plus } from 'lucide-react'
import { clock, num } from '../../wellness'
import type { Meal, Nutrients, Overview, RecordRow } from '../../wellness'
import { Button, Empty, List, Progress, Row, Section } from '../../ui'
import { MacroBars } from './MacroBars'
import { HEADLINE, kindTitle, macroShort, modeLine } from './nutritionText'

interface DayBlockProps {
  meals: RecordRow<Meal>[]
  overview: Overview | undefined
  onAdd: () => void
  onOpen: (record: RecordRow<Meal>) => void
}

const BARS = HEADLINE.filter((h) => ['protein', 'fat', 'carbs'].includes(h.key))

function sumOf(meals: RecordRow<Meal>[], key: string): number {
  return meals.reduce((n, m) => n + (m.data.total[key] ?? 0), 0)
}

function Hero({ eaten, target }: { eaten: number; target: number }) {
  const left = Math.round(target - eaten)
  let title = eaten === 0 ? 'Ничего не записано' : `Съедено ${num(eaten)} ккал`
  if (target > 0 && eaten > 0) title = left >= 0 ? `Осталось ${num(left)} ккал` : `Выше нормы на ${num(-left)} ккал`
  let secondary = ''
  if (target > 0) secondary = eaten === 0 ? `Норма на день ${num(target)} ккал` : `Съедено ${num(eaten)} из ${num(target)} ккал`
  return (
    <div data-testid="day-hero" className="px-4 md:px-0">
      <p data-testid="day-kcal" className="text-big font-semibold tabular-nums">
        {title}
      </p>
      {secondary && <p className="text-secondary text-muted">{secondary}</p>}
      {target > 0 && (
        <div className="mt-3">
          <Progress value={eaten} target={target} tone={eaten > target ? 'bad' : 'plain'} label="Калории за день" />
        </div>
      )}
    </div>
  )
}

export function DayBlock({ meals, overview, onAdd, onOpen }: DayBlockProps) {
  const ordered = [...meals].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const eaten = sumOf(meals, 'kcal')
  const targets: Nutrients = overview?.targets.values ?? {}
  const lines = BARS.map((h) => ({ ...h, value: sumOf(meals, h.key) }))
  return (
    <>
      <Hero eaten={eaten} target={targets.kcal ?? 0} />
      {overview && (
        <div className="mt-4" data-testid="macros">
          <MacroBars lines={lines} targets={targets} />
          <p data-testid="day-mode" className="mt-3 px-4 text-secondary text-muted md:px-0">
            {modeLine(overview.targets)}
          </p>
        </div>
      )}
      <div className="px-4 pt-5 md:hidden">
        <Button variant="primary" icon={Plus} block onClick={onAdd} data-testid="meal-add-phone">
          Добавить еду
        </Button>
      </div>
      <Section title="Приёмы пищи" count={ordered.length || undefined} testid="meals-section" className="mt-6">
        {ordered.length === 0 ? (
          <Empty testid="meals-empty" title="Ничего не записано">
            Добавьте еду кнопкой, пришлите фото или напишите боту.
          </Empty>
        ) : (
          <List testid="meal-list">
            {ordered.map((m) => (
              <Row
                key={m.id}
                testid="meal-card"
                leading={m.data.photo ? <img src={m.data.photo} alt="" className="h-10 w-10 rounded-lg object-cover" /> : undefined}
                title={m.data.title}
                secondary={[m.at ? clock(m.at) : '', kindTitle(m.data.kind), macroShort(m.data.total)].filter(Boolean).join(' · ')}
                value={`${num(m.data.total.kcal)} ккал`}
                onPress={() => onOpen(m)}
              />
            ))}
          </List>
        )}
      </Section>
    </>
  )
}
