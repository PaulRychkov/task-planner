import { Check } from 'lucide-react'
import { DateBadge } from '../../components/wellness/blocks'
import type { RecordRow, Workout } from '../../wellness'
import { Row } from '../../ui'
import { PerformedExercises } from './PerformedExercises'
import { dayName, workoutMeta } from './sportData'

interface WorkoutRowProps {
  record: RecordRow<Workout>
  showDate: boolean
  weights: boolean
  onOpen: (record: RecordRow<Workout>) => void
}

export function WorkoutRow({ record, showDate, weights, onOpen }: WorkoutRowProps) {
  const groups = record.data.groups.filter((g) => !g.skipped)
  const name = dayName(record.data.title, groups)
  const blurb = name.text || name.names
  const meta = workoutMeta(record)
  const showBlurb = blurb !== '' && blurb.toLowerCase() !== name.label.toLowerCase()
  return (
    <Row
      testid="workout-card"
      leading={
        showDate && record.date ? (
          <DateBadge date={record.date} />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-tint text-accent">
            <Check size={20} aria-hidden />
          </span>
        )
      }
      title={name.label || 'Тренировка'}
      secondary={
        <>
          {showBlurb && <span className="block">{blurb}</span>}
          {meta && <span className="block">{meta}</span>}
          <PerformedExercises groups={groups} weights={weights} />
        </>
      }
      wrap
      onPress={() => onOpen(record)}
      chevron
    />
  )
}

export function DayTitle({ label, sets }: { label: string; sets: string }) {
  return (
    <>
      {label}
      <span className="ml-2 text-secondary font-normal text-muted">{sets}</span>
    </>
  )
}
