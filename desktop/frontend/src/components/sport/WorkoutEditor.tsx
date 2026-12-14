import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { humanDate, weekdayOf } from '../../lib/dates'
import { atTime, clock, num, setsText, wellness } from '../../wellness'
import type { DoneExercise, DoneGroup, ExerciseGroup, LoadType, PlannedWorkout, RecordRow, Workout } from '../../wellness'
import { Chip, Fail, failText, Modal, Stepper } from '../wellness/ui'

interface Props {
  date: string
  record?: RecordRow<Workout>
  planned?: PlannedWorkout
  weights: boolean
  onClose: () => void
  onSaved: () => void
}

function fromPlan(p?: PlannedWorkout): Workout {
  return {
    title: p?.title ?? 'Тренировка',
    type: p?.type ?? 'strength',
    subtype: '',
    status: 'confirmed',
    program_id: p?.program_id,
    program_day: p?.program_day,
    source: 'app',
    groups: (p?.groups ?? []).map((g, i) => ({
      name: g.name,
      order: i + 1,
      planned_sets: g.sets,
      sets: g.sets,
      exercises: g.exercises.map((e) => ({ name: e.name, sets: e.sets ?? 0, weight: e.weight ?? 0, reps: parseInt(e.reps ?? '', 10) || 0 })),
    })),
  }
}

const exerciseSets = (exercises: DoneExercise[]) => exercises.reduce((n, e) => n + (e.by_set?.length || e.sets), 0)

function withExercises(g: DoneGroup, exercises: DoneExercise[]): DoneGroup {
  const before = exerciseSets(g.exercises)
  const after = exerciseSets(exercises)
  const unnamed = before > 0 ? Math.max(0, g.sets - before) : 0
  const sets = after === 0 ? g.sets : after < before ? after + unnamed : Math.max(after, before + unnamed)
  return { ...g, exercises, sets }
}

function ExerciseRow({ exercise, weights, onChange, onRemove }: { exercise: DoneExercise; weights: boolean; onChange: (e: DoneExercise) => void; onRemove: () => void }) {
  const bySet = exercise.by_set ?? []
  const detailed = bySet.length > 0
  const toggle = () => {
    if (detailed) onChange({ ...exercise, sets: bySet.length, by_set: undefined })
    else onChange({ ...exercise, by_set: Array.from({ length: Math.max(1, exercise.sets) }, () => ({ weight: exercise.weight ?? 0, reps: exercise.reps ?? 0 })) })
  }
  return (
    <div className="rounded-xl bg-slate-50 p-2.5" data-testid="exercise-row">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-sm font-medium">{exercise.name}</span>
        <button type="button" className="p-1 text-muted hover:text-danger" onClick={onRemove} aria-label="Убрать упражнение">
          <Trash2 size={15} />
        </button>
      </div>
      {!detailed && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Stepper value={exercise.sets} max={40} suffix="подх" onChange={(sets) => onChange({ ...exercise, sets })} />
          {weights && <Stepper value={exercise.weight ?? 0} step={2.5} max={999} suffix="кг" onChange={(weight) => onChange({ ...exercise, weight })} />}
          {weights && <Stepper value={exercise.reps ?? 0} max={200} suffix="повт" onChange={(reps) => onChange({ ...exercise, reps })} />}
        </div>
      )}
      {detailed && (
        <div className="mt-2 space-y-1.5">
          {bySet.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="w-5 text-xs tabular-nums text-muted">{i + 1}</span>
              <Stepper value={s.weight} step={2.5} suffix="кг" onChange={(weight) => onChange({ ...exercise, by_set: bySet.map((x, j) => (j === i ? { ...x, weight } : x)) })} />
              <Stepper value={s.reps} max={200} suffix="повт" onChange={(reps) => onChange({ ...exercise, by_set: bySet.map((x, j) => (j === i ? { ...x, reps } : x)) })} />
              <button type="button" className="p-1 text-muted hover:text-danger" aria-label="Убрать подход" onClick={() => onChange({ ...exercise, sets: bySet.length - 1, by_set: bySet.filter((_, j) => j !== i) })}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button type="button" className="btn-ghost px-2 py-1 text-xs" onClick={() => onChange({ ...exercise, by_set: [...bySet, { ...bySet[bySet.length - 1] }] })}>
            <Plus size={14} /> Подход
          </button>
        </div>
      )}
      {weights && (
        <button type="button" className="mt-1.5 text-xs text-primary-dark hover:underline" onClick={toggle}>
          {detailed ? 'Одним средним весом' : 'Вес для каждого подхода'}
        </button>
      )}
    </div>
  )
}

interface GroupProps {
  group: DoneGroup
  position: number
  known?: ExerciseGroup
  weights: boolean
  first: boolean
  last: boolean
  onChange: (g: DoneGroup) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
}

function GroupCard({ group, position, known, weights, first, last, onChange, onMove, onRemove }: GroupProps) {
  const [open, setOpen] = useState(group.exercises.length > 0)
  const [own, setOwn] = useState('')
  const counted = exerciseSets(group.exercises)
  const names = new Set(group.exercises.map((e) => e.name.toLowerCase()))
  const add = (name: string) => {
    const last = known?.exercises.find((e) => e.name === name)?.last
    const left = Math.max(1, (group.planned_sets || group.sets || 3) - counted)
    onChange(withExercises(group, [...group.exercises, { name, sets: last?.sets || Math.min(left, 4), weight: last?.weight ?? 0, reps: last?.reps ?? 0 }]))
  }
  const toggle = (name: string) =>
    names.has(name.toLowerCase())
      ? onChange(withExercises(group, group.exercises.filter((e) => e.name.toLowerCase() !== name.toLowerCase())))
      : add(name)
  return (
    <div data-testid="group-card" className={`rounded-2xl border border-slate-200 p-3 ${group.skipped ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-2.5">
        <input
          type="checkbox"
          className="h-5 w-5 shrink-0 accent-primary"
          checked={!group.skipped}
          aria-label={`Делал: ${group.name}`}
          onChange={(e) => onChange({ ...group, skipped: !e.target.checked, sets: e.target.checked ? group.planned_sets || group.sets || 3 : 0 })}
        />
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary-dark">{group.skipped ? '–' : position}</span>
        <button type="button" className="min-w-0 flex-1 truncate text-left text-sm font-semibold" onClick={() => setOpen(!open)}>
          {group.name}
        </button>
        {!group.skipped && counted === 0 && <Stepper value={group.sets} max={40} onChange={(sets) => onChange({ ...group, sets })} />}
        {!group.skipped && counted > 0 && <span className="text-sm font-semibold tabular-nums">{setsText(Math.max(group.sets, counted))}</span>}
        {!!group.planned_sets && <span className="hidden text-xs text-muted sm:inline">план {group.planned_sets}</span>}
        <span className="flex flex-col">
          <button type="button" className="text-muted enabled:hover:text-primary-dark disabled:opacity-30" disabled={first} onClick={() => onMove(-1)} aria-label="Раньше">
            <ArrowUp size={14} />
          </button>
          <button type="button" className="text-muted enabled:hover:text-primary-dark disabled:opacity-30" disabled={last} onClick={() => onMove(1)} aria-label="Позже">
            <ArrowDown size={14} />
          </button>
        </span>
        <button type="button" className="text-muted" onClick={() => setOpen(!open)} aria-label="Упражнения">
          {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </button>
      </div>
      {open && !group.skipped && (
        <div className="mt-3 space-y-2.5">
          {group.exercises.map((e, i) => (
            <ExerciseRow
              key={e.name}
              exercise={e}
              weights={weights}
              onChange={(next) => onChange(withExercises(group, group.exercises.map((x, j) => (j === i ? next : x))))}
              onRemove={() => onChange(withExercises(group, group.exercises.filter((_, j) => j !== i)))}
            />
          ))}
          <div className="flex flex-wrap gap-1.5">
            {(known?.exercises ?? []).map((e) => (
              <Chip key={e.name} on={names.has(e.name.toLowerCase())} onClick={() => toggle(e.name)}>
                {e.name}
                {weights && e.last && e.last.weight > 0 ? <span className="ml-1 text-xs opacity-70">{num(e.last.weight, 1)} кг</span> : null}
              </Chip>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const name = own.trim()
              if (name && !names.has(name.toLowerCase())) add(name)
              setOwn('')
            }}
          >
            <input className="input" placeholder="Своё упражнение" value={own} onChange={(e) => setOwn(e.target.value)} />
            <button className="btn-outline shrink-0" type="submit">
              Добавить
            </button>
          </form>
          <button type="button" className="text-xs text-danger hover:underline" onClick={onRemove}>
            Убрать группу
          </button>
        </div>
      )}
    </div>
  )
}

export default function WorkoutEditor({ date, record, planned, weights, onClose, onSaved }: Props) {
  const [workout, setWorkout] = useState<Workout>(() => {
    if (!record) return fromPlan(planned)
    if (record.data.groups.length === 0 && planned) return { ...record.data, title: planned.title, program_id: planned.program_id, program_day: planned.program_day, groups: fromPlan(planned).groups }
    return record.data
  })
  const [day, setDay] = useState(record?.date ?? date)
  const [start, setStart] = useState(clock(record?.data.started_at))
  const [end, setEnd] = useState(clock(record?.data.ended_at))
  const [types, setTypes] = useState<LoadType[]>([])
  const [known, setKnown] = useState<ExerciseGroup[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void Promise.all([wellness.loadTypes(), wellness.exercises()])
      .then(([t, k]) => {
        setTypes(t)
        setKnown(k)
      })
      .catch((e) => setError(failText(e)))
  }, [])

  const shelf = useMemo(() => new Map(known.map((g) => [g.group.toLowerCase(), g])), [known])
  const groups = workout.groups
  const setGroups = (next: DoneGroup[]) => setWorkout({ ...workout, groups: next })
  const move = (i: number, dir: -1 | 1) => {
    const next = [...groups]
    const [g] = next.splice(i, 1)
    next.splice(i + dir, 0, g)
    setGroups(next)
  }
  const used = new Set(groups.map((g) => g.name.toLowerCase()))
  const subtypes = types.find((t) => t.key === workout.type)?.subtypes ?? []

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
      setBusy(false)
    }
  }
  const submit = () =>
    run(() => {
      const started = start ? atTime(day, start) : undefined
      let ended = end ? atTime(day, end) : undefined
      if (started && ended && Date.parse(ended) < Date.parse(started)) ended = new Date(Date.parse(ended) + 86400000).toISOString()
      let order = 0
      const data: Workout = {
        ...workout,
        status: workout.status === 'skipped' ? 'skipped' : 'confirmed',
        started_at: started,
        ended_at: ended,
        groups: groups.map((g) => ({ ...g, order: g.skipped ? 0 : ++order })),
      }
      const input = { date: day, at: started ?? null, data }
      return record ? wellness.update('workout', record.id, input) : wellness.create('workout', input)
    })

  let position = 0
  return (
    <Modal
      wide
      title={`${workout.title} · ${weekdayOf(day)}, ${humanDate(day)}`}
      onClose={onClose}
      footer={
        <>
          <button data-testid="workout-save" className="btn-primary" disabled={busy} onClick={() => void submit()}>
            Сохранить
          </button>
          <button className="btn-ghost" onClick={onClose}>
            Отмена
          </button>
          {record && (
            <button className="btn ml-auto text-danger hover:bg-danger/10" disabled={busy} onClick={() => void run(() => wellness.remove('workout', record.id))}>
              <Trash2 size={16} /> Удалить
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="col-span-2">
            <span className="label">Название</span>
            <input className="input" value={workout.title} onChange={(e) => setWorkout({ ...workout, title: e.target.value })} />
          </label>
          <label>
            <span className="label">День</span>
            <input type="date" className="input" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="label">Начало</span>
              <input type="time" className="input px-2" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
            <label>
              <span className="label">Конец</span>
              <input type="time" className="input px-2" value={end} onChange={(e) => setEnd(e.target.value)} />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <Chip key={t.key} on={workout.type === t.key} onClick={() => setWorkout({ ...workout, type: t.key, subtype: '' })}>
              {t.title}
            </Chip>
          ))}
        </div>
        {subtypes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {subtypes.map((s) => (
              <Chip key={s} on={workout.subtype === s} onClick={() => setWorkout({ ...workout, subtype: workout.subtype === s ? '' : s })}>
                {s}
              </Chip>
            ))}
          </div>
        )}
        <div className="space-y-2.5">
          {groups.map((g, i) => (
            <GroupCard
              key={g.name}
              group={g}
              position={g.skipped ? 0 : ++position}
              known={shelf.get(g.name.toLowerCase())}
              weights={weights}
              first={i === 0}
              last={i === groups.length - 1}
              onChange={(next) => setGroups(groups.map((x, j) => (j === i ? next : x)))}
              onMove={(dir) => move(i, dir)}
              onRemove={() => setGroups(groups.filter((_, j) => j !== i))}
            />
          ))}
        </div>
        <div>
          <div className="label">Добавить группу</div>
          <div className="flex flex-wrap gap-1.5">
            {known
              .filter((g) => !used.has(g.group.toLowerCase()))
              .map((g) => (
                <Chip key={g.group} on={false} onClick={() => setGroups([...groups, { name: g.group, order: groups.length + 1, sets: 3, exercises: [] }])}>
                  {g.group}
                </Chip>
              ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Заметка</span>
          <textarea className="input" rows={2} value={workout.note ?? ''} onChange={(e) => setWorkout({ ...workout, note: e.target.value })} />
        </label>
      </div>
    </Modal>
  )
}
