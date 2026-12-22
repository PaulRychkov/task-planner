import { useState } from 'react'
import { useOverview } from '../../data/queries'
import { addDays } from '../../lib/dates'
import { num, plural } from '../../wellness'
import type { Overview } from '../../wellness'
import { Panel, StatTiles } from '../../components/wellness/blocks'
import { Await, Empty, Page, Section, Segmented } from '../../ui'
import { CaloriesChart } from './CaloriesChart'
import { Findings } from './Findings'
import { MacroBars } from './MacroBars'
import { NutrientGroups } from './NutrientGroups'
import { HEADLINE, modeLine } from './nutritionText'

const PERIODS = [7, 14, 30, 90]
const SCORE_DAYS_LEAST = 3
const SCORE_KNOWN_LEAST = 60

const days = (n: number) => `${n} ${plural(n, 'день', 'дня', 'дней')}`

function scoreNote(overview: Overview, period: number): string | null {
  if (overview.score !== null) return null
  if (overview.logged_days < SCORE_DAYS_LEAST) return `Для оценки рациона мало записей: ${days(overview.logged_days)} из ${period}.`
  return `Для оценки рациона мало данных о составе еды: он известен меньше чем для ${SCORE_KNOWN_LEAST} % калорий.`
}

function Conclusion({ overview, period }: { overview: Overview; period: number }) {
  const note = scoreNote(overview, period)
  const tiles = [{ label: 'Записано', value: `${days(overview.logged_days)} из ${period}`, testid: 'diet-days' }]
  if (overview.score !== null) tiles.push({ label: 'Польза рациона', value: num(overview.score), testid: 'diet-score' })
  return (
    <Section title={`Итог за ${days(period)}`} testid="diet-conclusion">
      <Panel>
        <StatTiles items={tiles} />
        {note && (
          <p data-testid="score-note" className="mt-3 text-body text-ink2">
            {note}
          </p>
        )}
        <p className="mt-3 text-secondary text-muted">Не считаются сегодняшний день и дни, где записано меньше половины нормы калорий, если есть полные.</p>
        <div className="mt-3 border-t border-hairline pt-3">
          {overview.findings.length > 0 ? <Findings findings={overview.findings} /> : <p className="text-body text-muted">Заметных отклонений от нормы нет.</p>}
        </div>
      </Panel>
    </Section>
  )
}

function Averages({ overview }: { overview: Overview }) {
  const lines = HEADLINE.map((h) => ({
    ...h,
    value: overview.nutrients.find((n) => n.key === h.key)?.average ?? 0,
  }))
  return (
    <Section title="В среднем за день" testid="macros">
      <Panel>
        <MacroBars lines={lines} targets={overview.targets.values} />
        <p className="mt-4 border-t border-hairline pt-3 text-secondary text-muted">{modeLine(overview.targets)}</p>
      </Panel>
    </Section>
  )
}

interface DietPageProps {
  today: string
  micro: boolean
  onOpenDay: (date: string) => void
  onClose: () => void
}

export function DietPage({ today, micro, onOpenDay, onClose }: DietPageProps) {
  const [period, setPeriod] = useState(14)
  const overview = useOverview(addDays(today, 1 - period), today)
  return (
    <Page title="Рацион" onClose={onClose} testid="diet-page">
      <div>
        <div>
          <Segmented
            label="Период"
            value={String(period)}
            options={PERIODS.map((p) => ({ value: String(p), label: `${p} дней`, testid: `period-${p}` }))}
            onChange={(value) => setPeriod(Number(value))}
          />
        </div>
        <div className="mt-4">
          <Await resource={overview} rows={5}>
            {(data) =>
              data.logged_days === 0 ? (
                <Empty testid="diet-empty" title="Оценки пока нет">
                  Она появится, когда будет записан хотя бы один день.
                </Empty>
              ) : (
                <>
                  <Conclusion overview={data} period={period} />
                  <Averages overview={data} />
                  <CaloriesChart overview={data} onPick={onOpenDay} />
                  {micro && (
                    <div className="mt-6">
                      <NutrientGroups overview={data} />
                    </div>
                  )}
                </>
              )
            }
          </Await>
        </div>
      </div>
    </Page>
  )
}
