import { useState } from 'react'
import { Panel, StatTiles, Meter } from '../../components/wellness/blocks'
import type { SportSummary } from '../../wellness'
import { Button, Section } from '../../ui'
import { openCount, volumeRows, volumeValue } from './sportData'

const SHOWN = 6

export function WeekVolume({ summary }: { summary: SportSummary }) {
  const [all, setAll] = useState(false)
  const rows = volumeRows(summary.week)
  const sets = openCount(
    summary.week.reduce((n, g) => n + g.sets, 0),
    summary.week.some((g) => g.partial),
  )
  const visible = all ? rows : rows.slice(0, SHOWN)
  return (
    <Section title="Подходы за неделю" testid="sport-volume">
      <Panel>
        <StatTiles
          testid="week-summary"
          items={[
            { label: 'Тренировок', value: summary.workouts },
            { label: 'Подходов', value: sets },
            { label: 'Дней подряд', value: summary.streak },
          ]}
        />
        {rows.length > 0 && (
          <ul className="mt-4 space-y-4">
            {visible.map((r) => (
              <li key={r.group}>
                {r.planned > 0 ? (
                  <Meter
                    testid="volume-row"
                    label={r.group}
                    text={volumeValue(r)}
                    value={r.sets}
                    target={r.planned}
                    tone={r.sets >= r.planned ? 'ok' : 'plain'}
                  />
                ) : (
                  <div data-testid="volume-row" className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words text-body">{r.group}</span>
                    <span className="shrink-0 text-secondary tabular-nums text-ink2">{volumeValue(r)}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {rows.length > SHOWN && (
          <Button variant="text" block className="mt-2" onClick={() => setAll(!all)} data-testid="volume-more">
            {all ? 'Свернуть' : `Показать все группы (${rows.length})`}
          </Button>
        )}
      </Panel>
    </Section>
  )
}
