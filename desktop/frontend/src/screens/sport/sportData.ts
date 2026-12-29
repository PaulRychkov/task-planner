import { dateLabel, weekdayOf } from '../../lib/dates'
import { capital, splitLabel } from '../../components/wellness/blocks'
import { clock, minutesBetween, num, plural, setsText } from '../../wellness'
import type { DoneExercise, DoneGroup, LastResult, PlannedWorkout, Program, RecordRow, SportSummary, Workout, WorkoutSet } from '../../wellness'

export const STATUS_WORD: Record<Workout['status'], string> = {
  confirmed: 'записана',
  measured: 'с браслета',
  skipped: 'пропущена',
}

export const UNLISTED = 'остальные подходы не записаны'

const KIND_WORD: Record<NonNullable<WorkoutSet['kind']>, string> = { warmup: 'разм.', work: '', max: 'макс.' }

export const isWorking = (s: WorkoutSet): boolean => !s.kind || s.kind === 'work'

const exerciseSets = (e: DoneExercise): number => Math.max(e.sets, e.by_set?.length ?? 0)

const isUncounted = (e: DoneExercise): boolean => exerciseSets(e) === 0 || (!!e.partial && e.sets <= (e.by_set?.length ?? 0))

export const listedSets = (exercises: DoneExercise[]): number => exercises.reduce((n, e) => n + exerciseSets(e), 0)

export const warmupSets = (exercises: DoneExercise[]): number =>
  exercises.reduce((n, e) => n + (e.by_set?.filter((s) => s.kind === 'warmup').length ?? 0), 0)

export function workingSets(g: DoneGroup): number {
  if (g.skipped) return 0
  return Math.max(0, Math.max(g.sets, listedSets(g.exercises)) - warmupSets(g.exercises))
}

export function isOpenEnded(g: DoneGroup): boolean {
  if (g.skipped) return false
  const listed = listedSets(g.exercises)
  const total = Math.max(g.sets, listed)
  const unfinished = !!g.partial || g.exercises.some(isUncounted)
  return total === 0 || (unfinished && total <= listed)
}

export function setsSummary(groups: DoneGroup[]): string {
  const sets = groups.reduce((n, g) => n + workingSets(g), 0)
  if (sets === 0) return ''
  return groups.some(isOpenEnded) ? `не меньше ${sets} ${plural(sets, 'подхода', 'подходов', 'подходов')}` : setsText(sets)
}

const figures = (weight = 0, reps = 0): string => {
  if (weight > 0 && reps > 0) return `${num(weight, 2)}×${reps}`
  if (weight > 0) return `${num(weight, 2)} кг`
  return reps > 0 ? `${reps} повт` : ''
}

const setLine = (s: WorkoutSet): string => [figures(s.weight, s.reps), s.kind ? KIND_WORD[s.kind] : ''].filter(Boolean).join(' ') || 'подход'

function statedBesideSets(exercise: DoneExercise): string {
  const sets = exercise.by_set ?? []
  if (sets.some((s) => isWorking(s) && (s.weight > 0 || s.reps > 0))) return ''
  const restated = sets.some((s) => !isWorking(s) && s.weight === (exercise.weight ?? 0) && (!exercise.reps || s.reps === exercise.reps))
  const stated = restated ? '' : figures(exercise.weight, exercise.reps)
  return stated && `рабочий ${stated}`
}

function unlistedLine(exercise: DoneExercise): string {
  if (!exercise.partial) return ''
  const listed = exercise.by_set?.length ?? 0
  return listed > 0 && exercise.sets > listed ? `${UNLISTED} (всего ${exercise.sets})` : UNLISTED
}

export function lastFigures(last: LastResult): string {
  if (last.weight > 0) {
    const weight = `${num(last.weight, 1)} кг`
    return last.reps > 0 ? `${weight} × ${last.reps}` : weight
  }
  if (last.sets > 0) return setsText(last.sets)
  return last.reps > 0 ? `${last.reps} повт` : ''
}

export const hasFigures = (last: LastResult): boolean => lastFigures(last) !== '' || last.best > 0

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
  const parts = [
    w.status === 'confirmed' ? '' : STATUS_WORD[w.status],
    setsSummary(w.groups),
    minutes > 0 ? `${minutes} мин` : '',
    w.calories ? `${num(w.calories)} ккал` : '',
    w.avg_heart_rate ? `пульс ${w.avg_heart_rate}${w.max_heart_rate ? `/${w.max_heart_rate}` : ''}` : '',
    w.started_at ? clock(w.started_at) : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

export function exerciseLine(exercise: DoneExercise, weights: boolean): string {
  const bySet = exercise.by_set ?? []
  const done =
    bySet.length > 0
      ? [...bySet.map(setLine), weights ? statedBesideSets(exercise) : '']
      : [
          exercise.sets > 0 ? setsText(exercise.sets) : '',
          weights && exercise.weight ? `${num(exercise.weight, 2)} кг` : '',
          weights && exercise.reps ? `${exercise.reps} повт` : '',
        ]
  return [...done, unlistedLine(exercise)].filter(Boolean).join(' · ')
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

const wasTrained = (row: VolumeRow): boolean => row.sets > 0 || !!row.partial

export function volumeRows(week: VolumeRow[]): VolumeRow[] {
  const ofProgram = week.filter((row) => row.planned > 0)
  const rows = ofProgram.length > 0 ? ofProgram : week.filter(wasTrained)
  const started = (row: VolumeRow): number => (wasTrained(row) ? 0 : 1)
  return [...rows].sort((a, b) => started(a) - started(b) || b.sets - a.sets || b.planned - a.planned || a.group.localeCompare(b.group, 'ru'))
}

export const openCount = (sets: number, open: boolean): string => {
  if (!open) return `${sets}`
  return sets > 0 ? `${sets}+` : '?'
}

export const volumeValue = (row: VolumeRow): string => {
  const done = openCount(row.sets, !!row.partial)
  if (row.planned > 0) return `${done} из ${row.planned}`
  return row.partial && row.sets === 0 ? 'число не записано' : done
}
