import { useState } from 'react'
import { useOverview } from '../../data/queries'
import { addDays } from '../../lib/dates'
import { num, plural } from '../../wellness'
import type { Overview } from '../../wellness'
import { Await, Empty, List, Page, Row, Section, Segmented } from '../../ui'
import { CaloriesChart } from './CaloriesChart'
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
  return (
    <Section title={`Итог за ${days(period)}`} testid="diet-conclusion">
      <div className="px-4 md:px-0">
        <p data-testid="diet-days" className="text-body text-ink">
          Записано: {days(overview.logged_days)} из {period}.
          {overview.score !== null && ` Польза рациона: ${num(overview.score)}.`}
        </p>
        {note && (
          <p data-testid="score-note" className="mt-1 text-body text-muted">
            {note}
          </p>
        )}
        <p className="mt-1 text-secondary text-muted">Не считаются сегодняшний день и дни, где записано меньше половины нормы калорий, если есть полные.</p>
      </div>
      {overview.findings.length > 0 ? (
        <div data-testid="findings" className="mt-2">
          <List>
            {overview.findings.map((f) => (
              <Row
                key={f.key}
                title={f.text}
                wrap
                leading={<span className={f.status === 'bit_low' ? 'h-2 w-2 rounded-full bg-accent' : 'h-2 w-2 rounded-full bg-danger'} aria-hidden />}
              />
            ))}
          </List>
        </div>
      ) : (
        <p className="mt-1 px-4 text-body text-muted md:px-0">Заметных отклонений от нормы нет.</p>
      )}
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
      <MacroBars lines={lines} targets={overview.targets.values} />
      <p className="mt-3 px-4 text-secondary text-muted md:px-0">{modeLine(overview.targets)}</p>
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
      <div className="-mx-4 md:mx-0">
        <div className="px-4 md:px-0">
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
