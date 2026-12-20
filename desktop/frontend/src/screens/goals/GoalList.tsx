import type { GoalView } from '../../wellness'
import { Disclosure, Empty, List, Progress, Row, Section } from '../../ui'
import { STATUS_TEXT, areaTitle, deadlineOf, figuresOf, isDone } from './goalData'

interface GoalListProps {
  goals: GoalView[]
  onOpen: (view: GoalView) => void
}

function GoalRow({ view, onOpen }: { view: GoalView; onOpen: (view: GoalView) => void }) {
  const g = view.goal
  const active = g.status === 'active'
  const note = active ? deadlineOf(view) : [STATUS_TEXT[g.status], areaTitle(g.area)].join(' · ')
  return (
    <Row
      testid="goal-card"
      title={<span className={g.status === 'dropped' ? 'line-through' : undefined}>{g.title}</span>}
      value={figuresOf(g)}
      wrap
      muted={!active}
      secondary={
        <>
          {note}
          {active && view.progress !== null && (
            <span className="mt-2 block">
              <Progress value={view.progress} target={1} thin tone={isDone(view) ? 'ok' : 'plain'} label={g.title} />
            </span>
          )}
        </>
      }
      onPress={() => onOpen(view)}
      chevron
    />
  )
}

export function GoalList({ goals, onOpen }: GoalListProps) {
  const active = goals.filter((g) => g.goal.status === 'active')
  const past = goals.filter((g) => g.goal.status !== 'active')
  return (
    <>
      <Section title="Цели" count={active.length || undefined} testid="goals-section">
        {active.length === 0 ? (
          <Empty testid="goals-empty" title="Целей пока нет">
            Добавьте цель кнопкой или скажите боту: он запишет.
          </Empty>
        ) : (
          <List testid="goal-list">
            {active.map((g) => (
              <GoalRow key={g.id} view={g} onOpen={onOpen} />
            ))}
          </List>
        )}
      </Section>
      {past.length > 0 && (
        <Section className="px-4 md:px-0" testid="goals-closed">
          <Disclosure title={`Закрытые: ${past.length}`} testid="goals-closed-toggle">
            <div className="-mx-4 md:mx-0">
              <List>
                {past.map((g) => (
                  <GoalRow key={g.id} view={g} onOpen={onOpen} />
                ))}
              </List>
            </div>
          </Disclosure>
        </Section>
      )}
    </>
  )
}
