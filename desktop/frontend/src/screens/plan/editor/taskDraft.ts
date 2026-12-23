import type { ActivityKind, MeasuredBy, RecurrenceKind, RecurrenceParams, Task, TaskInput } from '../../../types'
import { minutesToTime, timeToMinutes } from '../../../lib/dates'
import { MIN_PRIORITY } from '../../../lib/priority'
import { taskIsGoal, taskIsTimed } from '../../../lib/occurrences'
import { SR_PRESETS } from '../../../lib/recurrence'

export type TimeMode = 'none' | 'timed' | 'allday'

export type TaskType = 'todo' | 'goal' | 'event'

export const GOAL_DEFAULT_MINUTES = 30
export const GOAL_MIN_MINUTES = 5
export const EVENT_DEFAULT_MINUTES = 60
export const SLOT_EVENT_MINUTES = 30

export const CUSTOM_SCHEME = -1

export interface TaskDraft {
  type: TaskType
  title: string
  description: string
  topicId: string
  kind: RecurrenceKind
  weekdays: number[]
  every: number
  dayOfMonth: string
  scheme: number
  customScheme: string
  date: string
  mode: TimeMode
  time: string
  duration: number
  effort: number
  pomodoro: boolean
  activity: ActivityKind
  confirmStart: boolean
  measuredBy: MeasuredBy
  priority: number
  active: boolean
}

export type DraftErrors = Partial<Record<'title' | 'weekdays' | 'scheme' | 'dayOfMonth' | 'time' | 'date', string>>

const DEFAULT_WEEKDAYS = [1, 3, 5]
const DEFAULT_TIME = '09:00'

export function typeOfTask(task: Task | null): TaskType {
  if (!task) return 'todo'
  if (taskIsTimed(task)) return 'event'
  return taskIsGoal(task) ? 'goal' : 'todo'
}

function schemeOf(intervals: number[] | undefined): number {
  if (!intervals) return 0
  const key = intervals.join(',')
  return SR_PRESETS.findIndex((preset) => preset.intervals.join(',') === key)
}

export function originalDate(task: Task): string {
  return task.recurrence_kind === 'once' ? (task.due ?? task.start_date) : task.start_date
}

function atSlot(draft: TaskDraft, start: number): TaskDraft {
  return { ...draft, type: 'event', mode: 'timed', time: minutesToTime(start), duration: SLOT_EVENT_MINUTES }
}

export function draftFromTask(task: Task | null, date: string, start?: number): TaskDraft {
  const draft = storedDraft(task, date)
  return task === null && start !== undefined ? atSlot(draft, start) : draft
}

function storedDraft(task: Task | null, date: string): TaskDraft {
  const params: RecurrenceParams = task?.recurrence_params ?? {}
  const timed = task?.start_time_minutes != null
  return {
    type: typeOfTask(task),
    title: task?.title ?? '',
    description: task?.description ?? '',
    topicId: task?.topic_id ?? '',
    kind: task?.recurrence_kind ?? 'once',
    weekdays: params.days ?? DEFAULT_WEEKDAYS,
    every: params.n ?? 2,
    dayOfMonth: params.day_of_month ? String(params.day_of_month) : '',
    scheme: task && params.intervals ? schemeOf(params.intervals) : 0,
    customScheme: (params.intervals ?? SR_PRESETS[0].intervals).join(', '),
    date: task ? originalDate(task) : date,
    mode: task?.all_day ? 'allday' : timed ? 'timed' : 'none',
    time: timed ? minutesToTime(task!.start_time_minutes!) : DEFAULT_TIME,
    duration: task?.estimated_duration_minutes ?? 0,
    effort: task?.effort_minutes ?? 0,
    pomodoro: task?.requires_pomodoro ?? true,
    activity: task?.activity_kind || 'useful',
    confirmStart: task?.confirm_start ?? false,
    measuredBy: task?.measured_by ?? '',
    priority: Math.max(MIN_PRIORITY, task?.priority ?? MIN_PRIORITY),
    active: task?.is_active ?? true,
  }
}

export function draftWithType(draft: TaskDraft, type: TaskType): Partial<TaskDraft> {
  const leavingEvent = draft.type === 'event'
  const untimed: TimeMode = draft.mode === 'timed' ? 'none' : draft.mode
  if (type === 'event') {
    return { type, mode: 'timed', effort: 0, duration: draft.duration > 0 ? draft.duration : EVENT_DEFAULT_MINUTES }
  }
  const base = { type, mode: untimed, duration: leavingEvent ? 0 : draft.duration }
  if (type === 'goal') return { ...base, effort: draft.effort >= GOAL_MIN_MINUTES ? draft.effort : GOAL_DEFAULT_MINUTES }
  return { ...base, effort: 0 }
}

export function normalizeDraft(stored: Partial<TaskDraft>, fallback: TaskDraft): TaskDraft {
  const merged = { ...fallback, ...stored }
  if (stored.type) return merged
  const type: TaskType = merged.mode === 'timed' ? 'event' : merged.effort > 0 ? 'goal' : 'todo'
  return { ...merged, type }
}

export function intervalsOf(draft: TaskDraft): number[] {
  if (draft.scheme !== CUSTOM_SCHEME) return SR_PRESETS[draft.scheme]?.intervals ?? []
  return draft.customScheme
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter((value) => Number.isInteger(value) && value >= 0)
}

function paramsOf(draft: TaskDraft): RecurrenceParams | null {
  switch (draft.kind) {
    case 'days_of_week':
      return { days: [...draft.weekdays].sort((a, b) => a - b) }
    case 'every_n_days':
    case 'every_n_weeks':
      return { n: Math.max(1, draft.every) }
    case 'monthly':
      return { day_of_month: draft.dayOfMonth ? Number(draft.dayOfMonth) : null }
    case 'spaced_repetition':
      return { intervals: intervalsOf(draft) }
    default:
      return null
  }
}

export function validateDraft(draft: TaskDraft): DraftErrors {
  const errors: DraftErrors = {}
  if (!draft.title.trim()) errors.title = 'Введите название'
  if (!draft.date) errors.date = 'Укажите дату'
  if (draft.kind === 'days_of_week' && draft.weekdays.length === 0) errors.weekdays = 'Выберите хотя бы один день'
  if (draft.kind === 'spaced_repetition' && intervalsOf(draft).length === 0) errors.scheme = 'Укажите дни через запятую, например 0, 1, 3, 7'
  if (draft.kind === 'monthly' && draft.dayOfMonth) {
    const day = Number(draft.dayOfMonth)
    if (!Number.isInteger(day) || day < 1 || day > 31) errors.dayOfMonth = 'Число от 1 до 31'
  }
  if (draft.type === 'event' && timeToMinutes(draft.time) === null) errors.time = 'Укажите время'
  return errors
}

export function draftToInput(draft: TaskDraft, task: Task | null): TaskInput {
  const keepDates = task !== null && task.recurrence_kind === 'once' && draft.kind === 'once' && draft.date === originalDate(task)
  const timed = draft.type === 'event'
  const effort = draft.type === 'goal' && draft.effort > 0 ? draft.effort : null
  const duration = effort === null && draft.duration > 0 ? draft.duration : null
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    topic_id: draft.topicId || null,
    recurrence_kind: draft.kind,
    recurrence_params: paramsOf(draft),
    start_date: keepDates ? task.start_date : draft.date,
    due: keepDates ? task.due : null,
    start_time_minutes: timed ? timeToMinutes(draft.time) : null,
    estimated_duration_minutes: duration,
    effort_minutes: effort,
    all_day: !timed && draft.mode === 'allday',
    requires_pomodoro: draft.pomodoro,
    activity_kind: draft.activity,
    confirm_start: timed && draft.confirmStart,
    measured_by: timed ? draft.measuredBy : '',
    priority: draft.priority,
    is_active: draft.active,
  }
}
