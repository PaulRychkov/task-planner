import { dayMonth, humanDate } from '../../lib/dates'
import { num } from '../../wellness'
import type { Overview } from '../../wellness'
import { Panel } from '../../components/wellness/blocks'
import { Section, cn } from '../../ui'

const CHART_HEIGHT = 128
const MIN_BAR_PERCENT = 2
const DENSE_DAYS = 30

export function CaloriesChart({ overview, onPick }: { overview: Overview; onPick: (date: string) => void }) {
  const target = overview.targets.values.kcal ?? 0
  const top = Math.max(target, ...overview.days.map((d) => d.total.kcal ?? 0), 1)
  const first = overview.days[0]
  const last = overview.days[overview.days.length - 1]
  const partial = overview.days.some((d) => d.partial)
  const gap = overview.days.length > DENSE_DAYS ? 'gap-px' : 'gap-1'
  return (
    <Section title="Калории по дням" testid="calories-chart">
      <Panel>
        <div className="flex gap-2">
          <div className="flex w-12 shrink-0 flex-col justify-between text-caption tabular-nums text-muted" style={{ height: CHART_HEIGHT }}>
            <span>{num(top)}</span>
            <span>0</span>
          </div>
          <div className={cn('relative flex min-w-0 flex-1 items-end border-b border-hairline', gap)} style={{ height: CHART_HEIGHT }}>
            {target > 0 && (
              <span
                className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-muted"
                style={{ bottom: `${(target / top) * 100}%` }}
                aria-hidden
              />
            )}
            {overview.days.map((d) => (
              <button
                key={d.date}
                type="button"
                data-testid="calories-day"
                className="flex h-full min-w-0 max-w-16 flex-1 flex-col justify-end"
                aria-label={`${humanDate(d.date)}: ${num(d.total.kcal)} ккал${d.partial ? ', записан не полностью' : ''}`}
                onClick={() => onPick(d.date)}
              >
                <span
                  className={d.partial ? 'w-full rounded-t-md bg-muted/40' : 'w-full rounded-t-md bg-bright'}
                  style={{ height: `${Math.max(MIN_BAR_PERCENT, ((d.total.kcal ?? 0) / top) * 100)}%` }}
                />
              </button>
            ))}
          </div>
        </div>
        {first && last && (
          <div className="mt-1 flex justify-between pl-14 text-caption text-muted">
            <span>{dayMonth(first.date)}</span>
            {last.date !== first.date && <span>{dayMonth(last.date)}</span>}
          </div>
        )}
        <p className="mt-2 text-secondary text-muted">
          {target > 0 && `Пунктир — норма, ${num(target)} ккал. `}
          {partial && 'Серые столбцы — день записан не полностью. '}
          Нажмите на столбец, чтобы открыть день.
        </p>
      </Panel>
    </Section>
  )
}
