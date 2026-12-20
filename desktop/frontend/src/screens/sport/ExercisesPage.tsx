import { useExerciseGroups, useSportSummary } from '../../data/queries'
import { dateLabel } from '../../lib/dates'
import { num, setsText } from '../../wellness'
import type { KnownExercise } from '../../wellness'
import { Await, Empty, List, Page, Row, Section } from '../../ui'

function valueOf(last: NonNullable<KnownExercise['last']>): string {
  return last.weight > 0 ? `${num(last.weight, 1)} кг × ${last.reps}` : setsText(last.sets)
}

function noteOf(last: NonNullable<KnownExercise['last']>): string {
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
          const withLast = groups.filter((g) => g.exercises.some((e) => e.last))
          if (withLast.length === 0 && (summary.data?.last.length ?? 0) === 0) {
            return (
              <Empty testid="exercises-empty" title="Весов пока нет">
                Рабочие веса появятся после первой тренировки с упражнениями.
              </Empty>
            )
          }
          return (
            <div className="-mx-4 md:mx-0">
              {withLast.map((g) => (
                <Section key={g.group} title={g.group} testid="exercise-group">
                  <List>
                    {g.exercises
                      .filter((e) => e.last)
                      .map((e) => (
                        <Row key={e.name} testid="exercise-weight" title={e.name} secondary={noteOf(e.last!)} value={valueOf(e.last!)} />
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
