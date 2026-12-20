import { useMemo, useState } from 'react'
import { useOccurrences, useTasks, useTopics } from '../../data/queries'
import { dateLabel, weekdayFull } from '../../lib/dates'
import { count, duration, plural } from '../../lib/format'
import { useToday } from '../../lib/useToday'
import { Screen } from '../../shell/Screen'
import { Await, Empty, List, Progress, Row, Section, Segmented } from '../../ui'
import { BarChart, SERIES, dayReadout } from './BarChart'
import { dayStats, periodDates, sumDays, topicStats } from './statsData'

const PERIODS = [
  { value: '7', label: '7\u00a0дней', testid: 'period-7' },
  { value: '14', label: '14\u00a0дней', testid: 'period-14' },
  { value: '30', label: '30\u00a0дней', testid: 'period-30' },
]

const DAYS_WORD: Record<string, string> = { '7': '7 дней', '14': '14 дней', '30': '30 дней' }

export default function StatsScreen({ onBack }: { onBack?: () => void }) {
  const today = useToday()
  const [period, setPeriod] = useState('14')
  const [selected, setSelected] = useState<string | null>(null)
  const dates = useMemo(() => periodDates(today, Number(period)), [today, period])
  const occurrences = useOccurrences(dates[0], today)
  const tasks = useTasks()
  const topics = useTopics()
  const days = useMemo(() => dayStats(occurrences.data ?? [], dates, today), [occurrences.data, dates, today])
  const totals = useMemo(() => sumDays(days), [days])
  const byTopic = useMemo(() => topicStats(occurrences.data ?? [], tasks.data ?? [], topics.data ?? []), [occurrences.data, tasks.data, topics.data])
  const maxMinutes = Math.max(1, ...byTopic.filter((t) => t.depth === 0).map((t) => t.minutes))
  const picked = days.find((d) => d.date === selected)

  return (
    <Screen testid="stats-screen" title="Статистика" onBack={onBack}>
      <div className="px-4 pb-4 md:px-0">
        <Segmented value={period} options={PERIODS} onChange={(value) => { setPeriod(value); setSelected(null) }} label="Период" />
      </div>
      <Await resource={occurrences} rows={5}>
        {() => (
          <>
            <div className="px-4 md:px-0" data-testid="stats-main">
              <p className="text-big font-semibold tabular-nums" data-testid="stats-completed">
                {totals.completed}
              </p>
              <p className="text-body text-ink2">{plural(totals.completed, 'задача выполнена', 'задачи выполнены', 'задач выполнено')} за {DAYS_WORD[period]}</p>
              <p className="mt-1 text-secondary text-muted">
                Пропущено {totals.skipped} · Не сделано {totals.missed}
              </p>
            </div>
            <Section title="По дням" className="mt-6">
              <div className="px-4 md:px-0">
                <BarChart days={days} selected={selected} onSelect={setSelected} />
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Обозначения">
                  {SERIES.map((s) => (
                    <li key={s.key} className="flex items-center gap-2 text-secondary text-ink2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
                      {s.label}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 min-h-[40px] text-body" data-testid="stats-readout" aria-live="polite">
                  {picked ? `${weekdayFull(picked.date)}, ${dateLabel(picked.date)}: ${dayReadout(picked)}` : 'Нажмите на столбик, чтобы увидеть числа за день.'}
                </p>
              </div>
            </Section>
            <Section title="По темам" className="mt-6" testid="stats-topics">
              {byTopic.length === 0 ? (
                <Empty title="Пока нечего показать">Когда вы выполните задачи с темами, они появятся здесь.</Empty>
              ) : (
                <List>
                  {byTopic.map((t) => (
                    <Row
                      key={t.id}
                      testid="topic-stat"
                      leading={t.depth > 0 ? <span aria-hidden style={{ width: t.depth * 20 }} /> : undefined}
                      title={t.name}
                      value={t.minutes > 0 ? duration(t.minutes) : count(t.count, 'задача', 'задачи', 'задач')}
                      secondary={t.minutes > 0 ? <span className="mt-2 block"><Progress value={t.minutes} target={maxMinutes} label={t.name} /></span> : undefined}
                    />
                  ))}
                </List>
              )}
            </Section>
          </>
        )}
      </Await>
    </Screen>
  )
}
