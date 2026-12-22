import { useState } from 'react'
import { ArrowDown, ArrowUp, Minus, Plus } from 'lucide-react'
import { Panel } from '../../components/wellness/blocks'
import { Button, Segmented } from '../../ui'
import { num } from '../../wellness'
import type { BodySummary } from '../../wellness'
import { BodyChart, dateOf } from './BodyChart'
import { SERIES, changeText, directionOf, weeklyChange } from './bodyData'

const ARROWS = { up: ArrowUp, down: ArrowDown, flat: Minus }

function WeightFigure({ body }: { body: BodySummary }) {
  const weekly = body.weekly_trend ?? weeklyChange(body.history.weight)
  const trend = changeText(weekly, 'кг') ?? (body.weight ? `измерен ${dateOf(body.weight.at)}` : undefined)
  const direction = directionOf(weekly)
  const Arrow = direction ? ARROWS[direction] : null
  return (
    <div data-testid="body-weight" className="min-w-0">
      <p className="text-secondary text-muted">Вес</p>
      {body.weight ? (
        <>
          <p className="text-big font-semibold tabular-nums text-ink">
            <span>{num(body.weight.value, 1)}</span>
            {' '}
            <span className="text-section font-medium text-muted">кг</span>
          </p>
          {trend && (
            <p className="mt-0.5 flex items-center gap-1 text-secondary text-ink2">
              {Arrow && <Arrow size={16} className="shrink-0" aria-hidden />}
              <span className="min-w-0 break-words">{trend}</span>
            </p>
          )}
        </>
      ) : (
        <p className="text-section text-muted">нет данных</p>
      )}
    </div>
  )
}

function WeightChart({ body }: { body: BodySummary }) {
  const [series, setSeries] = useState('weight')
  const plotted = SERIES.filter((s) => (body.history[s.key]?.length ?? 0) > 1)
  const current = plotted.find((s) => s.key === series) ?? plotted[0]
  const firstAt = body.weight?.at ?? SERIES.map((s) => body.history[s.key]?.[0]?.at).find((at) => at !== undefined)
  return (
    <div data-testid="body-chart-block" className="mt-4 border-t border-hairline pt-4">
      {current ? (
        <>
          {plotted.length > 1 ? (
            <Segmented
              label="Показатель"
              value={current.key}
              options={plotted.map((s) => ({ value: s.key, label: s.label, testid: `series-${s.key}` }))}
              onChange={setSeries}
              className="mb-3"
            />
          ) : (
            current.key !== 'weight' && <p className="mb-2 text-secondary text-muted">{current.title}</p>
          )}
          <BodyChart key={current.key} points={body.history[current.key]} unit={current.unit} label={current.title} />
        </>
      ) : (
        firstAt && <p className="text-body text-muted">Один замер, {dateOf(firstAt)}. График появится со второго.</p>
      )}
    </div>
  )
}

export function WeightCard({ body, onMeasure }: { body: BodySummary; onMeasure: () => void }) {
  return (
    <Panel testid="weight-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <WeightFigure body={body} />
        <Button variant="tonal" icon={Plus} onClick={onMeasure} data-testid="measure-add">
          Записать замер
        </Button>
      </div>
      <WeightChart body={body} />
    </Panel>
  )
}
