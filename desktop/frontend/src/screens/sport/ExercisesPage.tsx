import { useExerciseGroups, useSportSummary } from '../../data/queries'
import { dateLabel } from '../../lib/dates'
import { num } from '../../wellness'
import type { KnownExercise, LastResult } from '../../wellness'
import { Await, Empty, List, Page, Row, Section } from '../../ui'
import { hasFigures, lastFigures } from './sportData'

const isWorthListing = (e: KnownExercise): boolean => !!e.last && hasFigures(e.last)

function noteOf(last: LastResult): string {
  const parts: string[] = []
  if (last.best > last.weight) parts.push(`лучший ${num(last.best, 1)} кг`)
  parts.push(dateLabel(last.date))
  return parts.join(' · ')
}

export function ExercisesPage({ onClose }: { onClose: () => void }) {
  const known = useExerciseGroups()
  const summary = useSportSummary()
  return (
    <Page title="Рабочие веса" onClose={onClose} testid="exercises-page">
      <Await resource={known}>
        {(groups) => {
          const withLast = groups.filter((g) => g.exercises.some(isWorthListing))
          if (withLast.length === 0 && !summary.data?.last.some(hasFigures)) {
            return (
              <Empty testid="exercises-empty" title="Весов пока нет">
                Запишите упражнения с весом и повторами в тренировке: здесь останется последний и лучший результат по каждому.
              </Empty>
            )
          }
          return (
            <div>
              {withLast.map((g) => (
                <Section key={g.group} title={g.group} testid="exercise-group">
                  <List>
                    {g.exercises.filter(isWorthListing).map((e) => (
                      <Row key={e.name} testid="exercise-weight" title={e.name} secondary={noteOf(e.last!)} value={<span className="font-semibold tabular-nums text-ink">{lastFigures(e.last!) || '—'}</span>} wrap />
                    ))}
                  </List>
                </Section>
              ))}
            </div>
          )
        }}
      </Await>
    </Page>
  )
}
