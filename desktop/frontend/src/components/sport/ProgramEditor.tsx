import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { WEEKDAYS_SHORT } from '../../lib/dates'
import { wellness } from '../../wellness'
import type { ExerciseGroup, LoadType, PlannedGroup, Program, ProgramDay, RecordRow } from '../../wellness'
import { Chip, Fail, failText, Modal, Stepper } from '../wellness/ui'

const EMPTY: Program = {
  title: 'Моя программа',
  type: 'strength',
  subtype: '',
  active: true,
  schedule: { mode: 'cycle', weekdays: [] },
  days: [{ title: 'День 1', groups: [] }],
}

function swap<T>(list: T[], i: number, j: number): T[] {
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

function GroupLine({ group, known, onChange, onUp, onDown, onRemove }: { group: PlannedGroup; known?: ExerciseGroup; onChange: (g: PlannedGroup) => void; onUp?: () => void; onDown?: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false)
  const chosen = new Set(group.exercises.map((e) => e.name.toLowerCase()))
  return (
    <div className="rounded-xl bg-slate-50 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="min-w-0 flex-1 truncate text-left text-sm font-medium" onClick={() => setOpen(!open)}>
          {group.name}
          <span className="ml-2 text-xs text-muted">{group.exercises.length > 0 ? group.exercises.map((e) => e.name).join(', ') : 'упражнения не заданы'}</span>
        </button>
        <Stepper value={group.sets} max={40} suffix="подх" onChange={(sets) => onChange({ ...group, sets })} />
        <button type="button" className="text-muted disabled:opacity-30" disabled={!onUp} onClick={onUp} aria-label="Выше">
          <ArrowUp size={15} />
        </button>
        <button type="button" className="text-muted disabled:opacity-30" disabled={!onDown} onClick={onDown} aria-label="Ниже">
          <ArrowDown size={15} />
        </button>
        <button type="button" className="text-muted hover:text-danger" onClick={onRemove} aria-label="Убрать группу">
          <Trash2 size={15} />
        </button>
      </div>
      {open && (
        <div className="mt-2.5 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {(known?.exercises ?? []).map((e) => (
              <Chip
                key={e.name}
                on={chosen.has(e.name.toLowerCase())}
                onClick={() =>
                  onChange({
                    ...group,
                    exercises: chosen.has(e.name.toLowerCase())
                      ? group.exercises.filter((x) => x.name.toLowerCase() !== e.name.toLowerCase())
                      : [...group.exercises, { name: e.name }],
                  })
                }
              >
                {e.name}
              </Chip>
            ))}
          </div>
          {group.exercises.map((e, i) => (
            <div key={e.name} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{e.name}</span>
              <Stepper value={e.sets ?? 0} max={40} suffix="подх" onChange={(sets) => onChange({ ...group, exercises: group.exercises.map((x, j) => (j === i ? { ...x, sets } : x)) })} />
              <input
                className="input w-24"
                placeholder="8–12"
                value={e.reps ?? ''}
                onChange={(ev) => onChange({ ...group, exercises: group.exercises.map((x, j) => (j === i ? { ...x, reps: ev.target.value } : x)) })}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ProgramEditor({ record, onClose, onSaved }: { record?: RecordRow<Program>; onClose: () => void; onSaved: () => void }) {
  const [program, setProgram] = useState<Program>(record?.data ?? EMPTY)
  const [types, setTypes] = useState<LoadType[]>([])
  const [known, setKnown] = useState<ExerciseGroup[]>([])
  const [picking, setPicking] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void Promise.all([wellness.loadTypes(), wellness.exercises()])
      .then(([t, k]) => {
        setTypes(t)
        setKnown(k)
      })
      .catch((e) => setError(failText(e)))
  }, [])

  const byWeekday = program.schedule.mode === 'weekdays'
  const weekdays = program.schedule.weekdays ?? []
  const setDays = (days: ProgramDay[]) => setProgram({ ...program, days })
  const setDay = (i: number, day: ProgramDay) => setDays(program.days.map((d, j) => (j === i ? day : d)))
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
    }
  }
  const save = () => run(() => (record ? wellness.update('program', record.id, { data: program }) : wellness.create('program', { data: program })))
  const subtypes = types.find((t) => t.key === program.type)?.subtypes ?? []

  return (
    <Modal
      wide
      title="Программа тренировок"
      onClose={onClose}
      footer={
        <>
          <button data-testid="program-save" className="btn-primary" onClick={() => void save()}>
            Сохранить
          </button>
          <button className="btn-ghost" onClick={onClose}>
            Отмена
          </button>
          {record && (
            <button className="btn ml-auto text-danger hover:bg-danger/10" onClick={() => void run(() => wellness.remove('program', record.id))}>
              <Trash2 size={16} /> Удалить
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        <label className="block">
          <span className="label">Название</span>
          <input className="input" value={program.title} onChange={(e) => setProgram({ ...program, title: e.target.value })} />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <Chip key={t.key} on={program.type === t.key} onClick={() => setProgram({ ...program, type: t.key, subtype: '' })}>
              {t.title}
            </Chip>
          ))}
        </div>
        {subtypes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {subtypes.map((s) => (
              <Chip key={s} on={program.subtype === s} onClick={() => setProgram({ ...program, subtype: program.subtype === s ? '' : s })}>
                {s}
              </Chip>
            ))}
          </div>
        )}
        <div>
          <div className="label">Как идут дни</div>
          <div className="flex flex-wrap gap-1.5">
            <Chip on={!byWeekday} onClick={() => setProgram({ ...program, schedule: { ...program.schedule, mode: 'cycle' } })}>
              По кругу
            </Chip>
            <Chip on={byWeekday} onClick={() => setProgram({ ...program, schedule: { ...program.schedule, mode: 'weekdays' } })}>
              По дням недели
            </Chip>
          </div>
          {!byWeekday && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">Дни тренировок</span>
              {WEEKDAYS_SHORT.map((w, i) => (
                <Chip
                  key={w}
                  on={weekdays.includes(i + 1)}
                  onClick={() =>
                    setProgram({
                      ...program,
                      schedule: { ...program.schedule, weekdays: weekdays.includes(i + 1) ? weekdays.filter((d) => d !== i + 1) : [...weekdays, i + 1] },
                    })
                  }
                >
                  {w}
                </Chip>
              ))}
              {weekdays.length === 0 && <span className="text-xs text-muted">каждый день</span>}
            </div>
          )}
        </div>
        {program.days.map((day, i) => {
          const used = new Set(day.groups.map((g) => g.name.toLowerCase()))
          return (
            <section key={i} data-testid="program-day" className="rounded-2xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary-dark">{i + 1}</span>
                <input className="input" value={day.title} onChange={(e) => setDay(i, { ...day, title: e.target.value })} />
                {byWeekday && (
                  <select className="input w-24" value={day.weekday ?? 0} onChange={(e) => setDay(i, { ...day, weekday: Number(e.target.value) })}>
                    <option value={0}>—</option>
                    {WEEKDAYS_SHORT.map((w, j) => (
                      <option key={w} value={j + 1}>
                        {w}
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="text-muted hover:text-danger" onClick={() => setDays(program.days.filter((_, j) => j !== i))} aria-label="Убрать день">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="space-y-2">
                {day.groups.map((g, j) => (
                  <GroupLine
                    key={g.name}
                    group={g}
                    known={known.find((k) => k.group.toLowerCase() === g.name.toLowerCase())}
                    onChange={(next) => setDay(i, { ...day, groups: day.groups.map((x, n) => (n === j ? next : x)) })}
                    onUp={j > 0 ? () => setDay(i, { ...day, groups: swap(day.groups, j, j - 1) }) : undefined}
                    onDown={j < day.groups.length - 1 ? () => setDay(i, { ...day, groups: swap(day.groups, j, j + 1) }) : undefined}
                    onRemove={() => setDay(i, { ...day, groups: day.groups.filter((_, n) => n !== j) })}
                  />
                ))}
              </div>
              <button type="button" className="btn-ghost mt-2 px-2 py-1 text-xs" onClick={() => setPicking(picking === i ? null : i)}>
                <Plus size={14} /> Группа мышц
              </button>
              {picking === i && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {known
                    .filter((g) => !used.has(g.group.toLowerCase()))
                    .map((g) => (
                      <Chip key={g.group} on={false} onClick={() => setDay(i, { ...day, groups: [...day.groups, { name: g.group, sets: 3, exercises: [] }] })}>
                        {g.group}
                      </Chip>
                    ))}
                </div>
              )}
            </section>
          )
        })}
        <button type="button" className="btn-outline" onClick={() => setDays([...program.days, { title: `День ${program.days.length + 1}`, groups: [] }])}>
          <Plus size={16} /> День
        </button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-primary" checked={program.active} onChange={(e) => setProgram({ ...program, active: e.target.checked })} />
          Занимаюсь по ней сейчас
        </label>
      </div>
    </Modal>
  )
}
