import { Plus } from 'lucide-react'
import { daysBetween, dayMonth, weekdayFull } from '../../lib/dates'
import { setsText } from '../../wellness'
import type { PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { Button, List, Row, Section } from '../../ui'
import { groupsLine, plannedSets, workoutLine } from './sportData'

interface TodayBlockProps {
  today: string
  next: PlannedWorkout | null
  doneToday: RecordRow<Workout>[]
  onRecord: () => void
  onOpen: (record: RecordRow<Workout>) => void
}

function heading(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === 0) return 'Тренировка сегодня'
  if (diff === 1) return 'Тренировка завтра'
  return 'Следующая тренировка'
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

export function TodayBlock({ today, next, doneToday, onRecord, onOpen }: TodayBlockProps) {
  if (doneToday.length > 0) {
    return (
      <Section title="Сегодня" testid="sport-today">
        <List>
          {doneToday.map((w) => (
            <Row key={w.id} testid="workout-card" title={w.data.title} secondary={workoutLine(w, false)} onPress={() => onOpen(w)} chevron />
          ))}
        </List>
        <RecordButton onRecord={onRecord} primary={false} className="px-4 pt-4 md:hidden" />
      </Section>
    )
  }
  if (next) {
    const when = daysBetween(today, next.date) > 1 ? `${weekdayFull(next.date)}, ${dayMonth(next.date)} · ` : ''
    return (
      <section data-testid="planned-card" className="px-4 md:px-0">
        <p className="text-secondary text-muted">{heading(next.date, today)}</p>
        <h2 className="mt-1 break-words text-title font-semibold">{next.title}</h2>
        <p className="text-secondary text-muted">
          {when}
          {groupsLine(next.groups)} · {setsText(plannedSets(next))}
        </p>
        <RecordButton onRecord={onRecord} primary className="mt-4 md:hidden" />
      </section>
    )
  }
  return (
    <section data-testid="sport-no-program" className="px-4 md:px-0">
      <h2 className="text-title font-semibold">Программы пока нет</h2>
      <p className="mt-1 text-body text-muted">Запишите тренировку или создайте программу: по ней здесь появится план на сегодня.</p>
      <RecordButton onRecord={onRecord} primary className="mt-4 md:hidden" />
    </section>
  )
}
