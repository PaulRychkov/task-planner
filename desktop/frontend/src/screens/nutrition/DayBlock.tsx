import { clock, num } from '../../wellness'
import type { Meal, Nutrients, Overview, RecordRow } from '../../wellness'
import { Panel } from '../../components/wellness/blocks'
import { Empty, List, Mark, Progress, Row, Section } from '../../ui'
import { Facts } from './Facts'
import { MacroColumns } from './MacroBars'
import { HEADLINE, kindTitle, macroShort, modeLine } from './nutritionText'

interface DayBlockProps {
  meals: RecordRow<Meal>[]
  overview: Overview | undefined
  onOpen: (record: RecordRow<Meal>) => void
}

const BARS = HEADLINE.filter((h) => ['protein', 'fat', 'carbs'].includes(h.key))

function sumOf(meals: RecordRow<Meal>[], key: string): number {
  return meals.reduce((n, m) => n + (m.data.total[key] ?? 0), 0)
}

function Hero({ eaten, target }: { eaten: number; target: number }) {
  const left = Math.round(target - eaten)
  let title = eaten === 0 ? 'Ничего не записано' : `Съедено ${num(eaten)}\u00a0ккал`
  if (target > 0) title = left >= 0 ? `Осталось ${num(left)}\u00a0ккал` : `Выше нормы на ${num(-left)}\u00a0ккал`
  let secondary = ''
  if (target > 0) secondary = eaten === 0 ? `Норма на день ${num(target)} ккал` : `Съедено ${num(eaten)} из ${num(target)} ккал`
  return (
    <>
      <p data-testid="day-kcal" className="text-big font-semibold tabular-nums">
        {title}
      </p>
      {secondary && <p className="text-secondary text-muted">{secondary}</p>}
      {target > 0 && (
        <div className="mt-3">
          <Progress value={eaten} target={target} tone={eaten > target ? 'bad' : 'plain'} label="Калории за день" />
        </div>
      )}
    </>
  )
}

export function DayBlock({ meals, overview, onOpen }: DayBlockProps) {
  const ordered = [...meals].sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''))
  const eaten = sumOf(meals, 'kcal')
  const targets: Nutrients = overview?.targets.values ?? {}
  const lines = BARS.map((h) => ({ ...h, value: sumOf(meals, h.key) }))
  return (
    <>
      <Panel testid="day-hero">
        <Hero eaten={eaten} target={targets.kcal ?? 0} />
        {overview && (
          <div data-testid="macros" className="mt-4 border-t border-hairline pt-3">
            <MacroColumns lines={lines} targets={targets} />
          </div>
        )}
      </Panel>
      <div className="mt-5">
        <Section title="Приёмы пищи" count={ordered.length || undefined} testid="meals-section">
          {ordered.length === 0 ? (
            <Empty testid="meals-empty" title="Ничего не записано">
              Запишите еду, пришлите фото или напишите боту.
            </Empty>
          ) : (
            <List testid="meal-list">
              {ordered.map((m) => (
                <Row
                  key={m.id}
                  testid="meal-card"
                  wrap
                  prefix={
                    m.data.photo ? (
                      <Mark>
                        <img src={m.data.photo} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      </Mark>
                    ) : undefined
                  }
                  title={m.data.title}
                  secondary={<Facts items={[m.at ? clock(m.at) : '', kindTitle(m.data.kind), macroShort(m.data.total)]} />}
                  value={<span className="tabular-nums text-ink2">{num(m.data.total.kcal)} ккал</span>}
                  onPress={() => onOpen(m)}
                />
              ))}
            </List>
          )}
        </Section>
      </div>
      {overview && (
        <p data-testid="day-mode" className="mt-4 px-1 text-secondary text-muted">
          {modeLine(overview.targets)}
        </p>
      )}
    </>
  )
}
