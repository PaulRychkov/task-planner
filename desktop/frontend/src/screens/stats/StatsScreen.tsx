import { useMemo, useState } from 'react'
import { TopicDot } from '../../components/Meta'
import { StatTiles } from '../../components/wellness/blocks'
import { useTopicTone } from '../../data/topicTones'
import { useOccurrences, useTasks, useTopics } from '../../data/queries'
import { dateLabel, weekdayFull } from '../../lib/dates'
import { count, duration } from '../../lib/format'
import { useToday } from '../../lib/useToday'
import { Screen } from '../../shell/Screen'
import { Await, Empty, List, Progress, Section, Segmented, cn } from '../../ui'
import { BarChart, SERIES, dayReadout } from './BarChart'
import { dayStats, periodDates, sumDays, topicStats } from './statsData'
import type { TopicStat } from './statsData'

const PERIODS = [
  { value: '7', label: '7\u00a0дней', testid: 'period-7' },
  { value: '14', label: '14\u00a0дней', testid: 'period-14' },
  { value: '30', label: '30\u00a0дней', testid: 'period-30' },
]

const DAYS_WORD: Record<string, string> = { '7': '7 дней', '14': '14 дней', '30': '30 дней' }
const INDENT = 20

function TopicLine({ stat, peak }: { stat: TopicStat; peak: number }) {
  const timed = stat.minutes > 0
  const toneOf = useTopicTone()
  return (
    <li
      data-testid="topic-stat"
      className="relative py-3 pr-4 after:absolute after:bottom-0 after:left-4 after:right-4 after:h-px after:bg-hairline last:after:hidden"
      style={{ paddingLeft: 16 + stat.depth * INDENT }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <TopicDot topicId={stat.id} />
          <span className={cn('min-w-0 break-words text-body', stat.depth === 0 ? 'font-medium text-ink' : 'text-ink2')}>{stat.name}</span>
        </span>
        <span className="shrink-0 text-body font-semibold tabular-nums text-ink">
          {timed ? duration(stat.minutes) : count(stat.count, 'задача', 'задачи', 'задач')}
        </span>
      </div>
      {timed && (
        <>
          <div className="mt-2">
            <Progress value={stat.minutes} target={peak} thin label={stat.name} color={toneOf(stat.id).solid} />
          </div>
          <p className="mt-1 text-caption text-muted">{count(stat.count, 'задача', 'задачи', 'задач')}</p>
        </>
      )}
    </li>
  )
}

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
  const peak = Math.max(1, ...byTopic.filter((t) => t.depth === 0).map((t) => t.minutes))
  const picked = days.find((d) => d.date === (selected ?? today))

  return (
    <Screen testid="stats-screen" title="Статистика" onBack={onBack}>
      <div className="pb-4">
        <Segmented value={period} options={PERIODS} onChange={(value) => { setPeriod(value); setSelected(null) }} label="Период" />
      </div>
      <Await resource={occurrences} rows={5}>
        {() => (
          <>
            <div data-testid="stats-main">
              <p className="mb-2 px-1 text-secondary text-muted">За {DAYS_WORD[period]}</p>
              <StatTiles
                items={[
                  { label: 'Выполнено', value: <span data-testid="stats-completed" className="text-accent">{totals.completed}</span> },
                  { label: 'Пропущено', value: <span data-testid="stats-skipped">{totals.skipped}</span> },
                  { label: 'Не сделано', value: <span data-testid="stats-missed">{totals.missed}</span> },
                ]}
              />
            </div>
            <Section title="По дням" className="mt-6">
              <div className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none p-3 md:rounded-xl md:p-4">
                <BarChart days={days} selected={picked?.date ?? null} onSelect={setSelected} />
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Обозначения">
                  {SERIES.map((s) => (
                    <li key={s.key} className="flex items-center gap-2 text-secondary text-ink2">
                      <span className="h-3 w-3 rounded-[4px] border" style={{ background: s.color, borderColor: s.edge === 'none' ? s.color : s.edge }} aria-hidden />
                      {s.label}
                    </li>
                  ))}
                </ul>
                {picked && (
                  <p className="mt-3 rounded-xl bg-fill px-3 py-2 text-body text-ink" data-testid="stats-readout" aria-live="polite">
                    <span className="block font-medium">{`${weekdayFull(picked.date)}, ${dateLabel(picked.date)}:`}</span>
                    <span className="block text-ink2">{dayReadout(picked)}</span>
                  </p>
                )}
              </div>
            </Section>
            <Section title="По темам" className="mt-6" testid="stats-topics">
              {byTopic.length === 0 ? (
                <div className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none md:rounded-xl">
                  <Empty title="Пока нечего показать">Когда вы выполните задачи с темами, они появятся здесь.</Empty>
                </div>
              ) : (
                <List>
                  {byTopic.map((t) => (
                    <TopicLine key={t.id} stat={t} peak={peak} />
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
