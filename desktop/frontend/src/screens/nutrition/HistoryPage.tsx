import { useMemo, useState } from 'react'
import { useAllMeals, useDayOverview } from '../../data/queries'
import { relativeDay } from '../../lib/dates'
import { clock, num } from '../../wellness'
import type { Meal, RecordRow } from '../../wellness'
import { Await, Button, Empty, Page, Progress, Row } from '../../ui'
import { Facts } from './Facts'
import { macroShort } from './nutritionText'

const PAGE_SIZE = 40

interface HistoryPageProps {
  today: string
  onOpen: (record: RecordRow<Meal>) => void
  onClose: () => void
}

interface DayCardProps {
  date: string
  today: string
  all: RecordRow<Meal>[]
  part: RecordRow<Meal>[]
  target: number
  onOpen: (record: RecordRow<Meal>) => void
}

function groupByDay(meals: RecordRow<Meal>[]): [string, RecordRow<Meal>[]][] {
  const map = new Map<string, RecordRow<Meal>[]>()
  for (const m of meals) {
    const key = m.date ?? ''
    map.set(key, [...(map.get(key) ?? []), m])
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
}

const kcalOf = (list: RecordRow<Meal>[]) => list.reduce((n, m) => n + (m.data.total.kcal ?? 0), 0)

function DayCard({ date, today, all, part, target, onOpen }: DayCardProps) {
  const eaten = kcalOf(all)
  const title = date ? relativeDay(date, today) : 'Без даты'
  return (
    <section data-testid="history-day" className="overflow-hidden rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none md:rounded-xl">
      <div className="px-4 pb-1 pt-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 truncate text-section font-semibold">{title}</h2>
          <span className="shrink-0 text-body tabular-nums text-ink2">{num(eaten)} ккал</span>
        </div>
        {target > 0 && (
          <div className="mt-2">
            <Progress value={eaten} target={target} thin label={`${title}: калории к норме`} />
          </div>
        )}
      </div>
      <ul>
        {part.map((m) => (
          <Row
            key={m.id}
            testid="history-meal"
            wrap
            title={m.data.title}
            secondary={<Facts items={[m.at ? clock(m.at) : '', macroShort(m.data.total)]} />}
            value={<span className="tabular-nums text-ink2">{num(m.data.total.kcal)} ккал</span>}
            onPress={() => onOpen(m)}
          />
        ))}
      </ul>
    </section>
  )
}

export function HistoryPage({ today, onOpen, onClose }: HistoryPageProps) {
  const meals = useAllMeals()
  const overview = useDayOverview(today)
  const target = overview.data?.targets.values.kcal ?? 0
  const [shown, setShown] = useState(PAGE_SIZE)
  const groups = useMemo(() => groupByDay(meals.data ?? []), [meals.data])
  const total = meals.data?.length ?? 0
  let left = shown
  return (
    <Page title="История питания" onClose={onClose} testid="history-page">
      <div>
        <Await resource={meals} rows={5}>
          {() =>
            groups.length === 0 ? (
              <Empty testid="history-empty" title="История пуста">
                Записанная еда будет собираться здесь по дням.
              </Empty>
            ) : (
              <>
                <div className="space-y-3">
                  {groups.map(([date, list]) => {
                    if (left <= 0) return null
                    const part = list.slice(0, left)
                    left -= part.length
                    return <DayCard key={date} date={date} today={today} all={list} part={part} target={target} onOpen={onOpen} />
                  })}
                </div>
                {total > shown && (
                  <div className="pt-4">
                    <Button variant="tonal" block onClick={() => setShown(shown + PAGE_SIZE)} data-testid="history-more">
                      Показать ещё
                    </Button>
                  </div>
                )}
              </>
            )
          }
        </Await>
      </div>
    </Page>
  )
}
