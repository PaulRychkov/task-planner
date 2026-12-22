import { num } from '../../wellness'
import type { NutrientView, Overview } from '../../wellness'
import { Panel } from '../../components/wellness/blocks'
import { Progress, Section } from '../../ui'
import { FULLY_KNOWN, GROUPS, STATUS_WORD, fine } from './nutritionText'

const SOURCES_SHOWN = 2

const off = (status: string) => status === 'high' || status === 'low'

function noteOf(n: NutrientView): string {
  const parts: string[] = []
  if (n.known < FULLY_KNOWN) parts.push(`известно для ${Math.round(n.known * 100)} % еды`)
  const sources = n.from.slice(0, SOURCES_SHOWN).map((f) => `${f.name} ${Math.round(f.share * 100)} %`)
  if (sources.length > 0) parts.push(`больше всего даёт: ${sources.join(', ')}`)
  return parts.join(' · ')
}

function valueOf(n: NutrientView): string {
  const average = num(n.average, fine(n.average))
  if (n.target <= 0) return `${average} ${n.unit}`
  return `${average} из ${n.kind === 'max' ? 'до ' : ''}${num(n.target, fine(n.target))} ${n.unit}`
}

function NutrientRow({ n }: { n: NutrientView }) {
  const status = STATUS_WORD[n.status]
  const note = noteOf(n)
  return (
    <li data-testid={`nutrient-${n.key}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 break-words text-body text-ink">{n.title}</span>
        <span className="shrink-0 text-secondary tabular-nums text-ink2">{valueOf(n)}</span>
      </div>
      {n.target > 0 && (
        <div className="mt-1.5">
          <Progress value={n.average} target={n.target} thin label={n.title} tone={off(n.status) ? 'bad' : n.status === 'ok' ? 'ok' : 'plain'} />
        </div>
      )}
      {(status || note) && (
        <p className="mt-1 break-words text-secondary text-muted">
          {status && <span className="font-medium text-ink2">{status}</span>}
          {status && note && ' · '}
          {note}
        </p>
      )}
    </li>
  )
}

export function NutrientGroups({ overview }: { overview: Overview }) {
  return (
    <div data-testid="nutrient-groups">
      {GROUPS.map((g) => {
        const rows = overview.nutrients.filter((n) => n.group === g.key)
        if (rows.length === 0) return null
        return (
          <Section key={g.key} title={g.title}>
            <Panel>
              <ul className="space-y-4">
                {rows.map((n) => (
                  <NutrientRow key={n.key} n={n} />
                ))}
              </ul>
            </Panel>
          </Section>
        )
      })}
    </div>
  )
}
