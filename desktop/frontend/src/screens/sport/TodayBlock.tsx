import { useState } from 'react'
import { Pill, PillRow } from '../../components/wellness/blocks'
import { daysBetween, dayMonth, weekdayFull } from '../../lib/dates'
import { num, setsText } from '../../wellness'
import type { PlannedExercise, PlannedGroup, PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { List, Section, cn } from '../../ui'
import { dayName, plannedSets } from './sportData'
import { WorkoutRow } from './WorkoutRow'

interface TodayBlockProps {
  today: string
  next: PlannedWorkout | null
  doneToday: RecordRow<Workout>[]
  weights: boolean
  onOpen: (record: RecordRow<Workout>) => void
}

function heading(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === 0) return 'Тренировка сегодня'
  if (diff === 1) return 'Тренировка завтра'
  return `Следующая тренировка · ${weekdayFull(date)}, ${dayMonth(date)}`
}

const CARD = 'rounded-2xl p-4 shadow-card md:rounded-xl md:p-5'
const PLAIN_CARD = cn(CARD, 'bg-surface md:border md:border-hairline md:shadow-none')
const SHOWN_EXERCISES = 8

function prescription(exercise: PlannedExercise, weights: boolean): string {
  const sets = exercise.sets ?? 0
  const volume = sets && exercise.reps ? `${sets} × ${exercise.reps}` : sets ? setsText(sets) : (exercise.reps ?? '')
  const load = weights && exercise.weight ? `${num(exercise.weight, 1)} кг` : ''
  return [volume, load].filter(Boolean).join(' · ')
}

function firstExercises(groups: PlannedGroup[], limit: number): PlannedGroup[] {
  let left = limit
  return groups.flatMap((group) => {
    if (left <= 0) return []
    const exercises = group.exercises.slice(0, left)
    left -= exercises.length
    return [{ ...group, exercises }]
  })
}

function ExercisePlan({ groups, weights }: { groups: PlannedGroup[]; weights: boolean }) {
  const [open, setOpen] = useState(false)
  const total = groups.reduce((n, g) => n + g.exercises.length, 0)
  const folded = !open && total > SHOWN_EXERCISES + 2
  return (
    <>
      <ul className="mt-3">
        {(folded ? firstExercises(groups, SHOWN_EXERCISES) : groups).map((group) => (
          <li key={group.name} className="border-t border-white/25 py-2 last:pb-0">
            <p className="flex items-baseline justify-between gap-3 text-secondary font-semibold text-white/90">
              <span className="min-w-0 break-words">{group.name}</span>
              <span className="shrink-0 tabular-nums">{setsText(group.sets)}</span>
            </p>
            <ul>
              {group.exercises.map((exercise, index) => (
                <li key={`${exercise.name}-${index}`} data-testid="planned-exercise" className="flex items-baseline justify-between gap-3 pt-1 text-body">
                  <span className="min-w-0 break-words">{exercise.name}</span>
                  <span className="shrink-0 text-secondary tabular-nums text-white/90">{prescription(exercise, weights)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {folded && (
        <button type="button" data-testid="exercises-more" onClick={() => setOpen(true)} className="mt-1 min-h-11 w-full rounded-xl text-body font-semibold text-white underline-offset-4 hover:underline">
          Все упражнения ({total})
        </button>
      )}
    </>
  )
}

function PlannedCard({ today, next, weights }: { today: string; next: PlannedWorkout; weights: boolean }) {
  const name = dayName(next.title, next.groups)
  const due = next.date === today
  const soft = due ? 'text-white/90' : 'text-ink2'
  const listed = due && next.groups.some((g) => g.exercises.length > 0)
  return (
    <section data-testid="planned-card" className={cn(CARD, due ? 'bg-accent text-white' : 'bg-tint text-ink')}>
      <p className={cn('text-secondary font-semibold', soft)}>{heading(next.date, today)}</p>
      <div className="mt-0.5 flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 break-words text-title font-bold">{name.label}</h2>
        <span className={cn('shrink-0 text-secondary tabular-nums', soft)}>{setsText(plannedSets(next))}</span>
      </div>
      {name.text && <p className={cn('mt-1 break-words text-body', soft)}>{name.text}</p>}
      {listed ? (
        <ExercisePlan groups={next.groups} weights={weights} />
      ) : (
        <PillRow className="mt-3">
          {next.groups.map((g) => (
            <Pill key={g.name} className="!bg-surface !text-ink">
              {g.name}
              <span className="ml-2 font-semibold tabular-nums">{g.sets}</span>
            </Pill>
          ))}
        </PillRow>
      )}
    </section>
  )
}

export function TodayBlock({ today, next, doneToday, weights, onOpen }: TodayBlockProps) {
  if (doneToday.length > 0) {
    return (
      <Section title="Сегодня" testid="sport-today">
        <List>
          {doneToday.map((w) => (
            <WorkoutRow key={w.id} record={w} showDate={false} weights={weights} onOpen={onOpen} />
          ))}
        </List>
      </Section>
    )
  }
  if (next) return <PlannedCard today={today} next={next} weights={weights} />
  return (
    <section data-testid="sport-no-program" className={PLAIN_CARD}>
      <h2 className="text-title font-semibold">Программы пока нет</h2>
      <p className="mt-1 text-body text-muted">Запишите тренировку или создайте программу: по ней здесь появится план на сегодня.</p>
    </section>
  )
}
