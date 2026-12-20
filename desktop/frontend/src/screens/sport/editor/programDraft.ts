import { nextUid } from '../../../lib/uid'
import type { PlannedGroup, Program, ProgramDay } from '../../../wellness'

export interface ProgramGroupDraft extends PlannedGroup {
  uid: number
}

export interface ProgramDayDraft {
  uid: number
  title: string
  weekday?: number
  groups: ProgramGroupDraft[]
}

export interface ProgramDraft {
  title: string
  type: string
  subtype: string
  active: boolean
  schedule: Program['schedule']
  note?: string
  days: ProgramDayDraft[]
}

export const EMPTY_PROGRAM: Program = {
  title: 'Моя программа',
  type: 'strength',
  subtype: '',
  active: true,
  schedule: { mode: 'cycle', weekdays: [] },
  days: [{ title: 'День 1', groups: [] }],
}

export const groupDraft = (g: PlannedGroup): ProgramGroupDraft => ({
  name: g.name,
  sets: g.sets,
  exercises: g.exercises.map((e) => ({ ...e })),
  uid: nextUid(),
})

export const dayDraft = (d: ProgramDay): ProgramDayDraft => ({
  uid: nextUid(),
  title: d.title,
  weekday: d.weekday,
  groups: d.groups.map(groupDraft),
})

export const programDraftOf = (program: Program): ProgramDraft => ({
  title: program.title,
  type: program.type,
  subtype: program.subtype ?? '',
  active: program.active,
  schedule: program.schedule,
  note: program.note,
  days: program.days.map(dayDraft),
})

export function toProgram(draft: ProgramDraft): Program {
  return {
    title: draft.title,
    type: draft.type,
    subtype: draft.subtype,
    active: draft.active,
    schedule: draft.schedule,
    note: draft.note,
    days: draft.days.map((d) => ({
      title: d.title,
      weekday: d.weekday,
      groups: d.groups.map((g) => ({ name: g.name, sets: g.sets, exercises: g.exercises })),
    })),
  }
}

export const duplicateDay = (d: ProgramDayDraft): ProgramDayDraft => ({
  uid: nextUid(),
  title: `${d.title} (копия)`,
  weekday: undefined,
  groups: d.groups.map((g) => ({ ...groupDraft(g) })),
})
