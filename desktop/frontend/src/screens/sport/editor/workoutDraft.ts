import { nextUid } from '../../../lib/uid'
import { atTime, clock } from '../../../wellness'
import type { DoneExercise, DoneGroup, PlannedExercise, PlannedGroup, PlannedWorkout, RecordRow, Workout } from '../../../wellness'
import { listedSets } from '../sportData'

export interface EditGroup extends DoneGroup {
  uid: number
}

export interface WorkoutDraft {
  base: Workout
  title: string
  type: string
  subtype: string
  note: string
  day: string
  start: string
  end: string
  groups: EditGroup[]
}

const DAY_MS = 86_400_000

const plannedExercise = (e: PlannedExercise): DoneExercise => ({
  name: e.name,
  sets: e.sets ?? 0,
  weight: e.weight ?? 0,
  reps: parseInt(e.reps ?? '', 10) || 0,
})

export const groupFromPlan = (g: PlannedGroup, order: number): DoneGroup => ({
  name: g.name,
  order,
  planned_sets: g.sets,
  sets: g.sets,
  exercises: g.exercises.map(plannedExercise),
})

function fromPlan(planned?: PlannedWorkout): Workout {
  return {
    title: planned?.title ?? 'Тренировка',
    type: planned?.type ?? 'strength',
    subtype: '',
    status: 'confirmed',
    program_id: planned?.program_id,
    program_day: planned?.program_day,
    source: 'app',
    groups: (planned?.groups ?? []).map((g, i) => groupFromPlan(g, i + 1)),
  }
}

function initialWorkout(record: RecordRow<Workout> | undefined, planned: PlannedWorkout | undefined): Workout {
  if (!record) return fromPlan(planned)
  if (record.data.groups.length === 0 && planned) {
    return { ...record.data, title: planned.title, program_id: planned.program_id, program_day: planned.program_day, groups: fromPlan(planned).groups }
  }
  return record.data
}

export function draftOf(record: RecordRow<Workout> | undefined, planned: PlannedWorkout | undefined, date: string): WorkoutDraft {
  const workout = initialWorkout(record, planned)
  return {
    base: workout,
    title: workout.title,
    type: workout.type,
    subtype: workout.subtype ?? '',
    note: workout.note ?? '',
    day: record?.date ?? date,
    start: clock(record?.data.started_at),
    end: clock(record?.data.ended_at),
    groups: workout.groups.map((g) => ({ ...g, uid: nextUid() })),
  }
}

export function toWorkout(draft: WorkoutDraft): { day: string; at: string | null; data: Workout } {
  const started = draft.start ? atTime(draft.day, draft.start) : undefined
  let ended = draft.end ? atTime(draft.day, draft.end) : undefined
  if (started && ended && Date.parse(ended) < Date.parse(started)) ended = new Date(Date.parse(ended) + DAY_MS).toISOString()
  let order = 0
  const data: Workout = {
    ...draft.base,
    title: draft.title,
    type: draft.type,
    subtype: draft.subtype,
    note: draft.note,
    status: draft.base.status === 'skipped' ? 'skipped' : 'confirmed',
    started_at: started,
    ended_at: ended,
    groups: draft.groups.map(({ uid, ...g }) => ({ ...g, order: g.skipped ? 0 : ++order })),
  }
  return { day: draft.day, at: started ?? null, data }
}

function setsAfter(stated: number, before: number, after: number): number {
  if (after === 0) return stated
  if (before === 0) return Math.max(stated, after)
  const unnamed = Math.max(0, stated - before)
  return after < before ? after + unnamed : Math.max(after, before + unnamed)
}

export function withExercises(group: EditGroup, exercises: DoneExercise[]): EditGroup {
  const sets = setsAfter(group.sets, listedSets(group.exercises), listedSets(exercises))
  return { ...group, exercises, sets }
}

export function moved<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item)
  return next
}
