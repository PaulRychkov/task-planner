import { DateBadge } from '../../components/wellness/blocks'
import type { RecordRow, Workout } from '../../wellness'
import { DoneMark, Mark, Row } from '../../ui'
import { PerformedExercises, isDescribed } from './PerformedExercises'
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
      className={showDate ? 'py-1' : undefined}
      top={groups.some(isDescribed)}
      prefix={
        showDate && record.date ? (
          <Mark>
            <DateBadge date={record.date} />
          </Mark>
        ) : (
          <DoneMark />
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
