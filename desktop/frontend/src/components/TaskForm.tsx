import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../api'
import { useBack } from '../back'
import type { ActivityKind, MeasuredBy, RecurrenceKind, Task, TaskInput, Topic } from '../types'
import { todayISO, timeToMinutes, minutesToTime, WEEKDAYS_SHORT } from '../lib/dates'
import { DURATIONS, KIND_LABELS, KIND_ORDER, paramsRequired, SR_PRESETS, START_TIMES } from '../lib/recurrence'
import { MIN_PRIORITY, PRIORITY_LEVELS, priorityWeightPercent } from '../lib/priority'

interface Props {
  task: Task | null
  topics: Topic[]
  onClose: () => void
  onSaved: () => Promise<void> | void
}

const ACTIVITY_KINDS: { value: ActivityKind; label: string }[] = [
  { value: 'useful', label: 'Полезное' },
  { value: 'unplanned', label: 'Нужное, но не работа (дорога, сборы)' },
  { value: 'rest', label: 'Отдых' },
]

const MEASURES: { value: MeasuredBy; label: string }[] = [
  { value: '', label: 'По плану' },
  { value: 'workout', label: 'Тренировкой с браслета' },
]

function presetIndexFor(intervals: number[] | undefined): number {
  if (!intervals) return 0
  const key = intervals.join(',')
  const idx = SR_PRESETS.findIndex((p) => p.intervals.join(',') === key)
  return idx >= 0 ? idx : -1
}

export default function TaskForm({ task, topics, onClose, onSaved }: Props) {
  useBack(onClose)
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [topicID, setTopicID] = useState(task?.topic_id ?? '')
  const [kind, setKind] = useState<RecurrenceKind>(task?.recurrence_kind ?? 'once')
  const [days, setDays] = useState<number[]>(task?.recurrence_params?.days ?? [1, 3, 5])
  const [n, setN] = useState(task?.recurrence_params?.n ?? 2)
  const [dayOfMonth, setDayOfMonth] = useState<string>(
    task?.recurrence_params?.day_of_month ? String(task.recurrence_params.day_of_month) : '',
  )
  const initialPreset = presetIndexFor(task?.recurrence_params?.intervals ?? undefined)
  const [srPreset, setSrPreset] = useState<number>(task ? initialPreset : 0)
  const [customIntervals, setCustomIntervals] = useState(
    task?.recurrence_params?.intervals?.join(', ') ?? '0, 1, 3, 7, 14, 30, 90',
  )
  const [startDate, setStartDate] = useState(task?.start_date ?? todayISO())
  const [due, setDue] = useState(task?.due ?? '')
  const [startTime, setStartTime] = useState(
    task?.start_time_minutes != null ? minutesToTime(task.start_time_minutes) : '',
  )
  const [duration, setDuration] = useState(
    task?.estimated_duration_minutes != null ? String(task.estimated_duration_minutes) : '',
  )
  const [allDay, setAllDay] = useState(task?.all_day ?? false)
  const [effort, setEffort] = useState(task?.effort_minutes != null ? String(task.effort_minutes) : '')
  const [requiresPomodoro, setRequiresPomodoro] = useState(task?.requires_pomodoro ?? true)
  const [activityKind, setActivityKind] = useState<ActivityKind>(task?.activity_kind || 'useful')
  const [confirmStart, setConfirmStart] = useState(task?.confirm_start ?? false)
  const [measuredBy, setMeasuredBy] = useState<MeasuredBy>(task?.measured_by ?? '')
  const [priority, setPriority] = useState(Math.max(MIN_PRIORITY, task?.priority ?? MIN_PRIORITY))
  const [isActive, setIsActive] = useState(task?.is_active ?? true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const intervals = useMemo(() => {
    if (srPreset >= 0) return SR_PRESETS[srPreset].intervals
    return customIntervals
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0)
  }, [srPreset, customIntervals])

  const toggleDay = (d: number) =>
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)))

  const submit = async () => {
    setError(null)
    const input: TaskInput = {
      title: title.trim(),
      description: description.trim() ? description.trim() : null,
      topic_id: topicID || null,
      recurrence_kind: kind,
      recurrence_params: null,
      start_date: startDate,
      due: kind === 'once' && due ? due : null,
      start_time_minutes: startTime ? timeToMinutes(startTime) : null,
      estimated_duration_minutes: duration ? Number(duration) : null,
      effort_minutes: !startTime && effort ? Number(effort) : null,
      all_day: allDay,
      requires_pomodoro: requiresPomodoro,
      activity_kind: activityKind,
      confirm_start: startTime ? confirmStart : false,
      measured_by: startTime ? measuredBy : '',
      priority,
      is_active: isActive,
    }
    if (paramsRequired(kind)) {
      if (kind === 'days_of_week') input.recurrence_params = { days }
      else if (kind === 'every_n_days' || kind === 'every_n_weeks') input.recurrence_params = { n }
      else if (kind === 'monthly')
        input.recurrence_params = { day_of_month: dayOfMonth ? Number(dayOfMonth) : null }
      else if (kind === 'spaced_repetition') input.recurrence_params = { intervals }
    }
    setSaving(true)
    try {
      if (task) await api.updateTask(task.id, input)
      else await api.createTask(input)
      await onSaved()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 sm:items-center" onClick={onClose}>
      <div
        className="card my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center mb-5">
          <h2 className="text-lg font-semibold">{task ? 'Редактировать задачу' : 'Новая задача'}</h2>
          <button className="btn-ghost ml-auto p-2" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2">
          <div className="col-span-full">
            <label className="label">Задача</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Что нужно делать" />
          </div>

          <div className="col-span-full">
            <label className="label">Заметка</label>
            <textarea className="input resize-none" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div>
            <label className="label">Тема</label>
            <select className="input" value={topicID} onChange={(e) => setTopicID(e.target.value)}>
              <option value="">Без темы</option>
              {topics.filter((t) => !t.is_archived).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Формат повторения</label>
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as RecurrenceKind)}>
              {KIND_ORDER.map((k) => (
                <option key={k} value={k}>{KIND_LABELS[k]}</option>
              ))}
            </select>
          </div>

          {kind === 'days_of_week' && (
            <div className="col-span-full">
              <label className="label">Дни недели</label>
              <div className="flex gap-1.5">
                {WEEKDAYS_SHORT.map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(i + 1)}
                    className={`h-9 w-11 rounded-xl border text-sm font-medium transition-colors ${
                      days.includes(i + 1)
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface border-slate-200 text-muted hover:border-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(kind === 'every_n_days' || kind === 'every_n_weeks') && (
            <div>
              <label className="label">{kind === 'every_n_days' ? 'Каждые N дней' : 'Каждые N недель'}</label>
              <input
                className="input"
                type="number"
                min={1}
                value={n}
                onChange={(e) => setN(Math.max(1, Number(e.target.value)))}
              />
            </div>
          )}

          {kind === 'monthly' && (
            <div>
              <label className="label">День месяца (пусто = как дата старта)</label>
              <input
                className="input"
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                placeholder="как в дате старта"
              />
            </div>
          )}

          {kind === 'spaced_repetition' && (
            <div className="col-span-full space-y-2">
              <label className="label">Схема закрепления</label>
              <select
                className="input"
                value={srPreset}
                onChange={(e) => setSrPreset(Number(e.target.value))}
              >
                {SR_PRESETS.map((p, i) => (
                  <option key={p.label} value={i}>{p.label}</option>
                ))}
                <option value={-1}>Свой набор интервалов</option>
              </select>
              {srPreset === -1 && (
                <input
                  className="input"
                  value={customIntervals}
                  onChange={(e) => setCustomIntervals(e.target.value)}
                  placeholder="0, 1, 3, 7, 14, 30, 90"
                />
              )}
              <div className="text-xs text-muted">Дни от даты старта: {intervals.join(' → ') || '—'}</div>
            </div>
          )}

          <div>
            <label className="label">С какого дня</label>
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>

          {kind === 'once' && (
            <div>
              <label className="label">Дедлайн</label>
              <input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </div>
          )}

          <div>
            <label className="label">Фикс. время (событие: созвон, зал)</label>
            <select className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} disabled={allDay || !!effort}>
              <option value="">Без времени</option>
              {START_TIMES.map((m) => (
                <option key={m} value={minutesToTime(m)}>{minutesToTime(m)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Длительность события</label>
            <select className="input" value={duration} onChange={(e) => setDuration(e.target.value)} disabled={allDay || !!effort}>
              <option value="">Не задана</option>
              {DURATIONS.map((d) => (
                <option key={d.minutes} value={d.minutes}>{d.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Трудозатраты, мин (≈ {effort ? Math.max(1, Math.round(Number(effort) / 25)) : 0} 🍅)</label>
            <input
              className="input"
              type="number"
              min="0"
              step="5"
              placeholder="Только для обычных задач"
              value={effort}
              disabled={!!startTime}
              onChange={(e) => setEffort(e.target.value)}
            />
          </div>

          <div>
            <label className="label">Приоритет</label>
            <select className="input" value={priority} onChange={(e) => setPriority(Number(e.target.value))}>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>{p} — {priorityWeightPercent(p)}%</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Как считается время</label>
            <select className="input" value={activityKind} onChange={(e) => setActivityKind(e.target.value as ActivityKind)}>
              {ACTIVITY_KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Фактическое время</label>
            <select
              className="input"
              value={startTime ? measuredBy : ''}
              disabled={!startTime}
              onChange={(e) => setMeasuredBy(e.target.value as MeasuredBy)}
            >
              {MEASURES.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-5 pb-2">
            <label className={'flex items-center gap-2 text-sm ' + (startTime ? 'cursor-pointer' : 'opacity-50')} title="Бот спросит «Начал?» с кнопками Да/Нет: событие может случиться в любое время">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={!!startTime && confirmStart}
                disabled={!startTime}
                onChange={(e) => setConfirmStart(e.target.checked)}
              />
              Спрашивать о начале
            </label>
          </div>

          <div className="flex items-end gap-5 pb-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
              Весь день
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={requiresPomodoro} onChange={(e) => setRequiresPomodoro(e.target.checked)} />
              Помидоры
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              Вкл
            </label>
          </div>
        </div>

        {error && <div className="mt-4 rounded-xl bg-danger/10 px-4 py-2.5 text-sm text-danger">{error}</div>}

        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-outline" onClick={onClose}>Отмена</button>
          <button className="btn-primary" onClick={() => void submit()} disabled={saving || !title.trim()}>
            {task ? 'Сохранить' : 'Создать'}
          </button>
        </div>
      </div>
    </div>
  )
}
