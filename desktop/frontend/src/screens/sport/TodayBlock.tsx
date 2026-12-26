import { Plus } from 'lucide-react'
import { Pill, PillRow } from '../../components/wellness/blocks'
import { daysBetween, dayMonth, weekdayFull } from '../../lib/dates'
import { setsText } from '../../wellness'
import type { PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { Button, List, Section } from '../../ui'
import { dayName, plannedSets } from './sportData'
import { WorkoutRow } from './WorkoutRow'

interface TodayBlockProps {
  today: string
  next: PlannedWorkout | null
  doneToday: RecordRow<Workout>[]
  weights: boolean
  onRecord: () => void
  onOpen: (record: RecordRow<Workout>) => void
}

function heading(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === 0) return 'Тренировка сегодня'
  if (diff === 1) return 'Тренировка завтра'
  return `Следующая тренировка · ${weekdayFull(date)}, ${dayMonth(date)}`
}

function RecordButton({ onRecord, primary, className }: { onRecord: () => void; primary: boolean; className: string }) {
  return (
    <div className={className}>
      <Button variant={primary ? 'primary' : 'tonal'} icon={Plus} block onClick={onRecord} data-testid="workout-record">
        Записать тренировку
      </Button>
    </div>
  )
}

const CARD = 'rounded-2xl border border-hairline bg-surface p-4 md:rounded-xl md:p-5'

export function TodayBlock({ today, next, doneToday, weights, onRecord, onOpen }: TodayBlockProps) {
  if (doneToday.length > 0) {
    return (
      <Section title="Сегодня" testid="sport-today">
        <List>
          {doneToday.map((w) => (
            <WorkoutRow key={w.id} record={w} showDate={false} weights={weights} onOpen={onOpen} />
          ))}
        </List>
        <RecordButton onRecord={onRecord} primary={false} className="pt-3 md:hidden" />
      </Section>
    )
  }
  if (next) {
    const name = dayName(next.title, next.groups)
    return (
      <section data-testid="planned-card" className={CARD}>
        <p className="text-secondary text-muted">{heading(next.date, today)}</p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 break-words text-title font-semibold">{name.label}</h2>
          <span className="shrink-0 text-secondary tabular-nums text-muted">{setsText(plannedSets(next))}</span>
        </div>
        {name.text && <p className="mt-1 break-words text-body text-ink2">{name.text}</p>}
        <PillRow className="mt-3">
          {next.groups.map((g) => (
            <Pill key={g.name} tone="accent">
              {g.name}
              <span className="ml-2 font-semibold tabular-nums">{g.sets}</span>
            </Pill>
          ))}
        </PillRow>
        <RecordButton onRecord={onRecord} primary className="mt-4 md:hidden" />
      </section>
    )
  }
  return (
    <section data-testid="sport-no-program" className={CARD}>
      <h2 className="text-title font-semibold">Программы пока нет</h2>
      <p className="mt-1 text-body text-muted">Запишите тренировку или создайте программу: по ней здесь появится план на сегодня.</p>
      <RecordButton onRecord={onRecord} primary className="mt-4 md:hidden" />
    </section>
  )
}
