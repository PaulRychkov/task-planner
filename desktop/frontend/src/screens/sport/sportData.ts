import { dateLabel, weekdayOf } from '../../lib/dates'
import { capital, splitLabel } from '../../components/wellness/blocks'
import { clock, minutesBetween, num, setsText } from '../../wellness'
import type { DoneExercise, PlannedWorkout, Program, RecordRow, SportSummary, Workout } from '../../wellness'

export const STATUS_WORD: Record<Workout['status'], string> = {
  confirmed: 'записана',
  measured: 'с браслета',
  skipped: 'пропущена',
}

export const workoutSets = (w: Workout): number => w.groups.reduce((n, g) => n + (g.skipped ? 0 : g.sets), 0)

export const plannedSets = (p: PlannedWorkout): number => p.groups.reduce((n, g) => n + g.sets, 0)

export const groupsLine = (groups: { name: string; sets: number }[]): string => groups.map((g) => `${g.name} ${g.sets}`).join(' · ')

export interface DayName {
  label: string
  text: string
  names: string
}

const namesOf = (groups: { name: string }[]): string => capital(groups.map((g) => g.name.toLowerCase()).join(', '))

export function dayName(title: string, groups: { name: string }[]): DayName {
  const { label, text } = splitLabel(title)
  const names = namesOf(groups)
  if (!label) return { label: title, text: '', names }
  const restated = text.toLowerCase() === names.toLowerCase()
  return { label, text: restated ? '' : text, names }
}

export const dayWithWeekday = (date: string): string => `${weekdayOf(date)}, ${dateLabel(date)}`

export function workoutMeta(record: RecordRow<Workout>): string {
  const w = record.data
  const minutes = minutesBetween(w.started_at, w.ended_at)
  const sets = workoutSets(w)
  const parts = [
    w.status === 'confirmed' ? '' : STATUS_WORD[w.status],
    sets > 0 ? setsText(sets) : '',
    minutes > 0 ? `${minutes} мин` : '',
    w.calories ? `${num(w.calories)} ккал` : '',
    w.avg_heart_rate ? `пульс ${w.avg_heart_rate}${w.max_heart_rate ? `/${w.max_heart_rate}` : ''}` : '',
    w.started_at ? clock(w.started_at) : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

export function exerciseLine(exercise: DoneExercise, weights: boolean): string {
  if (exercise.by_set?.length) return exercise.by_set.map((s) => `${num(s.weight, 1)}×${s.reps}`).join(', ')
  const parts = [setsText(exercise.sets)]
  if (weights && exercise.weight) parts.push(`${num(exercise.weight, 1)} кг`)
  if (weights && exercise.reps) parts.push(`${exercise.reps} повт`)
  return parts.join(' · ')
}

export function planFor(record: RecordRow<Workout>, programs: RecordRow<Program>[], fallbackDate: string): PlannedWorkout | undefined {
  const program = programs.find((p) => p.id === record.data.program_id)
  const day = record.data.program_day
  if (!program || day === undefined || !program.data.days[day]) return undefined
  const planned = program.data.days[day]
  return {
    date: record.date ?? fallbackDate,
    program_id: program.id,
    program_day: day,
    title: planned.title,
    type: program.data.type,
    groups: planned.groups,
  }
}

export type VolumeRow = SportSummary['week'][number]

export function volumeRows(week: VolumeRow[]): VolumeRow[] {
  const ofProgram = week.filter((row) => row.planned > 0)
  const rows = ofProgram.length > 0 ? ofProgram : week.filter((row) => row.sets > 0)
  const started = (row: VolumeRow): number => (row.sets > 0 ? 0 : 1)
  return [...rows].sort((a, b) => started(a) - started(b) || b.sets - a.sets || b.planned - a.planned || a.group.localeCompare(b.group, 'ru'))
}

export const volumeValue = (row: VolumeRow): string => (row.planned > 0 ? `${row.sets} из ${row.planned}` : `${row.sets}`)
