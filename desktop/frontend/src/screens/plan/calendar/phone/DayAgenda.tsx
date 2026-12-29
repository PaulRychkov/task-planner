import { Check, ChevronRight, Utensils } from 'lucide-react'
import { aboutNode } from '../../../../components/Meta'
import type { FeatureSwitches } from '../../../../features'
import { minutesToTime } from '../../../../lib/dates'
import { goalMinutes, isGoal, isOpen, isOverdue, isRoutine, startOf, titleOf } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import { Barbell, List, Row, cn } from '../../../../ui'
import type { DaySummary } from '../../../../wellness'
import { DoneButton } from '../../../today/OccurrenceRow'
import type { OccurrenceActions } from '../../../today/occurrenceActions'
import { dayTitle } from '../DayPanel'
import { foodFacts, workoutFacts } from './dayFacts'

interface DayAgendaProps {
  date: string
  today: string
  items: Occurrence[]
  summary?: DaySummary
  features: FeatureSwitches
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
  onRecords: (date: string, part: 'sport' | 'nutrition') => void
  onDrill: (date: string) => void
}

const CHIP = 'flex min-h-11 min-w-0 items-center'
const PILL = 'flex min-h-8 min-w-0 items-center gap-1.5 rounded-xl bg-surface px-3 text-secondary text-ink shadow-card'

function valueOf(o: Occurrence): string {
  if (o.status === 'skipped') return o.moved_note ?? 'пропущено'
  const start = startOf(o)
  if (start !== null) return minutesToTime(start)
  return isGoal(o) ? `${Math.max(0, o.progress_minutes)} / ${goalMinutes(o)} мин` : ''
}

export function DayAgenda({ date, today, items, summary, features, actions, onOpen, onRecords, onDrill }: DayAgendaProps) {
  const listed = items.filter((o) => o.status !== 'rescheduled')
  const special = listed.filter((o) => !isRoutine(o))
  const routine = listed.filter(isRoutine)
  const food = features.on('nutrition.calendar') ? foodFacts(summary) : null
  const workout = features.on('sport.calendar') ? workoutFacts(summary) : null

  const row = (o: Occurrence) => {
    const value = valueOf(o)
    return (
      <Row
        key={o.id}
        testid="agenda-row"
        even
        muted={!isOpen(o)}
        title={<span className="line-clamp-2">{titleOf(o)}</span>}
        secondary={aboutNode(o)}
        value={
          value ? (
            <span className={cn('whitespace-nowrap text-secondary font-medium tabular-nums', !isOpen(o) ? 'text-muted' : isOverdue(o, today) ? 'text-danger' : 'text-ink2')}>{value}</span>
          ) : undefined
        }
        prefix={<DoneButton goal={isGoal(o) ? { done: o.progress_minutes, target: goalMinutes(o) } : undefined} occurrence={o} onComplete={() => actions.complete(o)} busy={actions.busy} />}
        onPress={() => onOpen(o)}
      />
    )
  }

  return (
    <div data-testid="day-agenda" className="min-h-0 grow overflow-y-auto overscroll-contain border-t border-hairline bg-canvas px-3 pb-3">
      <h3 className="text-section font-semibold">
        <button
          type="button"
          onClick={() => onDrill(date)}
          aria-label={`${dayTitle(date, today)}: открыть день`}
          data-testid="month-open-day"
          className="flex min-h-11 w-full items-center gap-2 rounded-xl pl-1 text-left active:bg-fill"
        >
          <span className="min-w-0 flex-1 truncate">{dayTitle(date, today)}</span>
          <ChevronRight size={22} className="shrink-0 text-accent" aria-hidden />
        </button>
      </h3>
      {(food || workout) && (
        <div className="flex flex-wrap gap-x-2">
          {workout && (
            <button type="button" data-testid="agenda-workout" data-state={workout.state} onClick={() => onRecords(date, 'sport')} className={CHIP}>
              <span className={PILL}>
                {workout.state === 'done' ? (
                  <Check size={14} strokeWidth={3} className="shrink-0 text-success" aria-hidden />
                ) : (
                  <Barbell size={14} className="shrink-0 text-ink2" aria-hidden />
                )}
                <span className={cn('truncate', workout.state === 'skipped' && 'text-muted line-through')}>{workout.text}</span>
              </span>
            </button>
          )}
          {food && (
            <button type="button" data-testid="agenda-food" onClick={() => onRecords(date, 'nutrition')} className={CHIP}>
              <span className={PILL}>
                <Utensils size={14} className="shrink-0 text-ink2" aria-hidden />
                <span className="truncate">{food.short}</span>
              </span>
            </button>
          )}
        </div>
      )}
      {listed.length === 0 && (
        <p data-testid="agenda-empty" className="px-1 py-2 text-body text-muted">
          На этот день дел нет.
        </p>
      )}
      {special.length > 0 && <List className="mt-1">{special.map(row)}</List>}
      {routine.length > 0 && (
        <>
          <h4 className="flex min-h-8 items-end px-1 pb-1 text-secondary font-semibold text-ink2">Распорядок</h4>
          <List>{routine.map(row)}</List>
        </>
      )}
    </div>
  )
}
