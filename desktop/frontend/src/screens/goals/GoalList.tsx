import type { ReactNode } from 'react'
import type { GoalView } from '../../wellness'
import { Disclosure, Empty, Progress, Section, cn } from '../../ui'
import { STATUS_TEXT, areaTitle, deadlineOf, figuresOf, isDone } from './goalData'

interface GoalListProps {
  goals: GoalView[]
  onOpen: (view: GoalView) => void
}

function GoalCard({ view, onOpen }: { view: GoalView; onOpen: (view: GoalView) => void }) {
  const g = view.goal
  const active = g.status === 'active'
  const figures = figuresOf(g)
  const note = active ? deadlineOf(view) || STATUS_TEXT.active : [STATUS_TEXT[g.status], areaTitle(g.area)].join(' · ')
  return (
    <li data-testid="goal-card" className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none md:rounded-xl">
      <button
        type="button"
        onClick={() => onOpen(view)}
        className="block w-full rounded-[inherit] px-4 py-3 text-left transition-colors hover:bg-fill active:bg-tint"
      >
        <span className="flex items-start justify-between gap-3">
          <span
            className={cn(
              'line-clamp-2 min-w-0 flex-1 break-words text-body font-medium',
              active ? 'text-ink' : 'text-muted',
              g.status === 'dropped' && 'line-through',
            )}
          >
            {g.title}
          </span>
          {figures && <span className={cn('shrink-0 text-section font-semibold tabular-nums', active ? 'text-ink' : 'text-muted')}>{figures}</span>}
        </span>
        {active && view.progress !== null && (
          <span className="mt-3 block">
            <Progress value={view.progress} target={1} tone={isDone(view) ? 'ok' : 'plain'} label={g.title} />
          </span>
        )}
        <span className="mt-2 block truncate text-secondary text-muted">{note}</span>
      </button>
    </li>
  )
}

function Cards({ goals, onOpen, testid }: GoalListProps & { testid?: string }) {
  return (
    <ul data-testid={testid} className="space-y-3">
      {goals.map((g) => (
        <GoalCard key={g.id} view={g} onOpen={onOpen} />
      ))}
    </ul>
  )
}

export function GoalList({ goals, onOpen, action }: GoalListProps & { action?: ReactNode }) {
  const active = goals.filter((g) => g.goal.status === 'active')
  const past = goals.filter((g) => g.goal.status !== 'active')
  return (
    <>
      <Section title="Цели" count={active.length || undefined} testid="goals-section" action={action}>
        {active.length === 0 ? (
          <div className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none md:rounded-xl">
            <Empty testid="goals-empty" title="Целей пока нет">
              Добавьте цель кнопкой «{action ? 'Новая цель' : 'Добавить цель'}» или скажите боту: он запишет.
            </Empty>
          </div>
        ) : (
          <Cards goals={active} onOpen={onOpen} testid="goal-list" />
        )}
      </Section>
      {past.length > 0 && (
        <Section testid="goals-closed">
          <Disclosure title={`Закрытые: ${past.length}`} testid="goals-closed-toggle">
            <div>
              <Cards goals={past} onOpen={onOpen} />
            </div>
          </Disclosure>
        </Section>
      )}
    </>
  )
}
