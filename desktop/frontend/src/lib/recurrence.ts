import type { RecurrenceKind, RecurrenceParams, Task } from '../types'
import { WEEKDAYS_SHORT } from './dates'

export const KIND_LABELS: Record<RecurrenceKind, string> = {
  once: 'Не повторять',
  daily: 'Каждый день',
  weekdays: 'По будням',
  weekends: 'По выходным',
  days_of_week: 'По дням недели',
  every_n_days: 'Через несколько дней',
  every_n_weeks: 'Через несколько недель',
  monthly: 'Раз в месяц',
  spaced_repetition: 'Повторение по схеме',
}

export const KIND_ORDER: RecurrenceKind[] = [
  'once',
  'daily',
  'weekdays',
  'weekends',
  'days_of_week',
  'every_n_days',
  'every_n_weeks',
  'monthly',
  'spaced_repetition',
]

export interface SRPreset {
  label: string
  intervals: number[]
}

export const SR_PRESETS: SRPreset[] = [
  { label: 'Обычная: 0, 1, 3, 7, 14, 30, 90 дней', intervals: [0, 1, 3, 7, 14, 30, 90] },
  { label: 'Долгая: 0, 1, 3, 7, 14, 30, 60, 90, 180, 365 дней', intervals: [0, 1, 3, 7, 14, 30, 60, 90, 180, 365] },
  { label: 'Плотная: 0, 1, 2, 4, 7, 14, 21, 30, 60, 90 дней', intervals: [0, 1, 2, 4, 7, 14, 21, 30, 60, 90] },
  { label: 'Как в Anki: 0, 1, 4, 10, 25, 60, 150 дней', intervals: [0, 1, 4, 10, 25, 60, 150] },
]

export function describeRecurrence(task: Task): string {
  const params: RecurrenceParams = task.recurrence_params ?? {}
  switch (task.recurrence_kind) {
    case 'once':
      return 'Один раз'
    case 'daily':
      return 'Каждый день'
    case 'weekdays':
      return 'По будням'
    case 'weekends':
      return 'По выходным'
    case 'days_of_week':
      return (params.days ?? []).map((d) => WEEKDAYS_SHORT[d - 1]).join(', ')
    case 'every_n_days':
      return params.n === 2 ? 'Через день' : `Каждые ${params.n} дн.`
    case 'every_n_weeks':
      return params.n === 1 ? 'Раз в неделю' : `Раз в ${params.n} нед.`
    case 'monthly':
      return params.day_of_month ? `Раз в месяц, ${params.day_of_month}-го числа` : 'Раз в месяц'
    case 'spaced_repetition':
      return `По схеме: ${(params.intervals ?? []).join(', ')}`
  }
}

export function paramsRequired(kind: RecurrenceKind): boolean {
  return !['once', 'daily', 'weekdays', 'weekends'].includes(kind)
}
