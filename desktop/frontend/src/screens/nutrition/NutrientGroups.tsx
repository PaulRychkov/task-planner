import { num } from '../../wellness'
import type { NutrientView, Overview } from '../../wellness'
import { Progress, List, Row, Section } from '../../ui'
import { FULLY_KNOWN, GROUPS, STATUS_WORD, fine } from './nutritionText'

const SOURCES_SHOWN = 2

const off = (status: string) => status === 'high' || status === 'low'

function noteOf(n: NutrientView): string {
  const parts: string[] = []
  if (STATUS_WORD[n.status]) parts.push(STATUS_WORD[n.status])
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

export function NutrientGroups({ overview }: { overview: Overview }) {
  return (
    <div data-testid="nutrient-groups">
      {GROUPS.map((g) => {
        const rows = overview.nutrients.filter((n) => n.group === g.key)
        if (rows.length === 0) return null
        return (
          <Section key={g.key} title={g.title}>
            <List>
              {rows.map((n) => (
                <Row
                  key={n.key}
                  testid={`nutrient-${n.key}`}
                  title={n.title}
                  value={valueOf(n)}
                  wrap
                  secondary={
                    <>
                      {noteOf(n)}
                      {n.target > 0 && (
                        <span className="mt-2 block">
                          <Progress value={n.average} target={n.target} thin label={n.title} tone={off(n.status) ? 'bad' : n.status === 'ok' ? 'ok' : 'plain'} />
                        </span>
                      )}
                    </>
                  }
                />
              ))}
            </List>
          </Section>
        )
      })}
    </div>
  )
}
