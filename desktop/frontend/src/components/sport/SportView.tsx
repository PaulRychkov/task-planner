import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarCheck, Check, Dumbbell, Flame, HeartPulse, Pencil, Plus, Timer } from 'lucide-react'
import { humanDate, todayISO, weekdayOf } from '../../lib/dates'
import { clock, minutesBetween, num, plural, setsText, wellness } from '../../wellness'
import type { ExerciseGroup, PlannedWorkout, Program, RecordRow, SportSummary, Workout } from '../../wellness'
import type { FeatureSwitches } from '../../features'
import { Bar, Empty, Fail, failText, Tabs } from '../wellness/ui'
import WorkoutEditor from './WorkoutEditor'
import ProgramEditor from './ProgramEditor'

type Tab = 'now' | 'history' | 'program' | 'exercises'

const STATUS: Record<Workout['status'], { title: string; tone: string }> = {
  confirmed: { title: 'записана', tone: 'bg-success/10 text-success' },
  measured: { title: 'с браслета, без упражнений', tone: 'bg-primary/10 text-primary-dark' },
  skipped: { title: 'пропущена', tone: 'bg-slate-100 text-muted' },
}

const workoutSets = (w: Workout) => w.groups.reduce((n, g) => n + (g.skipped ? 0 : g.sets), 0)

function exerciseLine(w: Workout['groups'][number]['exercises'][number], weights: boolean): string {
  if (w.by_set?.length) return w.by_set.map((s) => `${num(s.weight, 1)}×${s.reps}`).join(', ')
  const parts = [setsText(w.sets)]
  if (weights && w.weight) parts.push(`${num(w.weight, 1)} кг`)
  if (weights && w.reps) parts.push(`${w.reps} повт`)
  return parts.join(' · ')
}

export function WorkoutCard({ record, weights, onEdit }: { record: RecordRow<Workout>; weights: boolean; onEdit: () => void }) {
  const w = record.data
  const minutes = minutesBetween(w.started_at, w.ended_at)
  const sets = workoutSets(w)
  const status = STATUS[w.status]
  return (
    <article data-testid="workout-card" className="card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="font-semibold">{w.title}</h3>
        <span className={`rounded-lg px-2 py-0.5 text-xs font-medium ${status.tone}`}>{status.title}</span>
        <span className="text-sm text-muted">
          {record.date && `${weekdayOf(record.date)}, ${humanDate(record.date)}`}
          {w.started_at && ` · ${clock(w.started_at)}${w.ended_at ? `–${clock(w.ended_at)}` : ''}`}
        </span>
        <button className="btn-ghost ml-auto px-2 py-1" onClick={onEdit} aria-label="Изменить тренировку">
          <Pencil size={16} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {minutes > 0 && (
          <span className="flex items-center gap-1">
            <Timer size={14} /> {minutes} мин
          </span>
        )}
        {sets > 0 && (
          <span className="flex items-center gap-1">
            <Dumbbell size={14} /> {setsText(sets)}
          </span>
        )}
        {!!w.calories && (
          <span className="flex items-center gap-1">
            <Flame size={14} /> {w.calories} ккал
          </span>
        )}
        {!!w.avg_heart_rate && (
          <span className="flex items-center gap-1">
            <HeartPulse size={14} /> {w.avg_heart_rate}
            {w.max_heart_rate ? ` / ${w.max_heart_rate}` : ''}
          </span>
        )}
        {w.subtype && <span>{w.subtype}</span>}
      </div>
      {w.groups.length > 0 && (
        <ol className="mt-3 space-y-2">
          {w.groups.map((g) => (
            <li key={g.name} className={`text-sm ${g.skipped ? 'text-muted line-through' : ''}`}>
              <div className="flex items-baseline gap-2">
                <span className="w-4 shrink-0 text-xs tabular-nums text-muted">{g.skipped ? '' : g.order}</span>
                <span className="font-medium">{g.name}</span>
                {!g.skipped && (
                  <span className="text-xs tabular-nums text-muted">
                    {g.planned_sets && g.planned_sets !== g.sets ? `${g.sets} из ${g.planned_sets} подходов` : setsText(g.sets)}
                  </span>
                )}
              </div>
              {g.exercises.map((e) => (
                <div key={e.name} className="ml-6 flex flex-wrap gap-x-2 text-xs text-muted">
                  <span className="text-ink">{e.name}</span>
                  <span className="tabular-nums">{exerciseLine(e, weights)}</span>
                </div>
              ))}
            </li>
          ))}
        </ol>
      )}
      {w.note && <p className="mt-2 text-sm text-muted">{w.note}</p>}
    </article>
  )
}

export function PlannedCard({ planned, title, onDone }: { planned: PlannedWorkout; title: string; onDone?: () => void }) {
  const sets = planned.groups.reduce((n, g) => n + g.sets, 0)
  return (
    <article data-testid="planned-card" className="card border-primary/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <div className="text-xs font-medium text-primary-dark">{title}</div>
          <h3 className="text-lg font-semibold">{planned.title}</h3>
        </div>
        {onDone && (
          <button data-testid="planned-done" className="btn-primary ml-auto" onClick={onDone}>
            <Check size={16} /> Записать
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {planned.groups.map((g) => (
          <span key={g.name} className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm">
            {g.name} <b className="tabular-nums">{g.sets}</b>
          </span>
        ))}
      </div>
      <div className="mt-2 text-xs text-muted">{setsText(sets)}</div>
    </article>
  )
}

interface Editing {
  date: string
  record?: RecordRow<Workout>
  planned?: PlannedWorkout
}

export default function SportView({ features }: { features: FeatureSwitches }) {
  const [tab, setTab] = useState<Tab>('now')
  const [summary, setSummary] = useState<SportSummary | null>(null)
  const [workouts, setWorkouts] = useState<RecordRow<Workout>[]>([])
  const [programs, setPrograms] = useState<RecordRow<Program>[]>([])
  const [known, setKnown] = useState<ExerciseGroup[]>([])
  const [editing, setEditing] = useState<Editing | null>(null)
  const [program, setProgram] = useState<{ record?: RecordRow<Program> } | null>(null)
  const [group, setGroup] = useState('')
  const [error, setError] = useState<string | null>(null)
  const weights = features.on('sport.weights')
  const today = todayISO()

  const load = useCallback(async () => {
    try {
      const [s, w, p, k] = await Promise.all([wellness.sport(), wellness.list<Workout>('workout'), wellness.list<Program>('program'), wellness.exercises()])
      setSummary(s)
      setWorkouts(w)
      setPrograms(p)
      setKnown(k)
      setError(null)
    } catch (e) {
      setError(failText(e))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const tabs = useMemo(
    () =>
      [
        { key: 'now' as const, title: 'Сейчас', show: true },
        { key: 'history' as const, title: 'История', show: features.on('sport.history') },
        { key: 'program' as const, title: 'Программа', show: features.on('sport.program') },
        { key: 'exercises' as const, title: 'Упражнения', show: weights },
      ].filter((t) => t.show),
    [features, weights],
  )
  const doneToday = workouts.filter((w) => w.date === today)
  const groups = useMemo(() => [...new Set(workouts.flatMap((w) => w.data.groups.filter((g) => !g.skipped).map((g) => g.name)))], [workouts])
  const shown = group ? workouts.filter((w) => w.data.groups.some((g) => !g.skipped && g.name === group)) : workouts
  const planFor = (w: RecordRow<Workout>): PlannedWorkout | undefined => {
    const p = programs.find((x) => x.id === w.data.program_id)
    const day = w.data.program_day
    if (!p || day === undefined || !p.data.days[day]) return undefined
    return { date: w.date ?? today, program_id: p.id, program_day: day, title: p.data.days[day].title, type: p.data.type, groups: p.data.days[day].groups }
  }
  const edit = (w: RecordRow<Workout>) => setEditing({ date: w.date ?? today, record: w, planned: planFor(w) })

  return (
    <div data-testid="sport-view" className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Спорт</h1>
        <Tabs value={tab} options={tabs} onChange={setTab} />
        <button data-testid="workout-add" className="btn-primary ml-auto" onClick={() => setEditing({ date: today })}>
          <Plus size={16} /> Тренировка
        </button>
      </div>
      <Fail text={error} />

      {tab === 'now' && summary && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile value={num(summary.workouts)} title="тренировок за 7 дней" />
            <Tile value={num(summary.week.reduce((n, g) => n + g.sets, 0))} title="подходов за 7 дней" />
            <Tile value={`${summary.streak}`} title={`${plural(summary.streak, 'день', 'дня', 'дней')} подряд`} />
            <Tile value={num(workouts.length)} title="всего в истории" />
          </div>
          {doneToday.map((w) => (
            <WorkoutCard key={w.id} record={w} weights={weights} onEdit={() => edit(w)} />
          ))}
          {summary.next && doneToday.length === 0 && (
            <PlannedCard
              planned={summary.next}
              title={summary.next.date === today ? 'Сегодня по программе' : `Следующая: ${weekdayOf(summary.next.date)}, ${humanDate(summary.next.date)}`}
              onDone={() => setEditing({ date: today, planned: summary.next! })}
            />
          )}
          {summary.planned.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <CalendarCheck size={16} className="text-primary" /> Дальше по программе
              </h2>
              <div className="divide-y divide-slate-100">
                {summary.planned.slice(doneToday.length === 0 ? 1 : 0, 7).map((p) => (
                  <div key={p.date} className="flex flex-wrap items-baseline gap-x-3 py-2 text-sm">
                    <span className="w-28 shrink-0 text-muted">
                      {weekdayOf(p.date)}, {humanDate(p.date).split(' ').slice(0, 2).join(' ')}
                    </span>
                    <span className="font-medium">{p.title}</span>
                    <span className="text-xs text-muted">{p.groups.map((g) => `${g.name} ${g.sets}`).join(' · ')}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {features.on('sport.volume') && summary.week.length > 0 && (
            <section className="card p-4">
              <h2 className="mb-3 text-sm font-semibold">Подходы по группам за 7 дней</h2>
              <div className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">
                {summary.week.map((g) => (
                  <div key={g.group}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{g.group}</span>
                      <span className="tabular-nums text-muted">
                        {g.sets}
                        {g.planned > 0 && ` из ${g.planned}`}
                      </span>
                    </div>
                    <Bar value={g.sets} target={g.planned || g.sets} tone={g.planned > 0 && g.sets >= g.planned ? 'ok' : 'plain'} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {tab === 'history' && (
        <>
          {groups.length > 0 && (
            <select className="input w-auto" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Группа мышц">
              <option value="">Все группы</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          )}
          {summary && shown.length === 0 && <Empty>Тренировок пока нет. Запиши первую кнопкой вверху или расскажи боту.</Empty>}
          {shown.map((w) => (
            <WorkoutCard key={w.id} record={w} weights={weights} onEdit={() => edit(w)} />
          ))}
        </>
      )}

      {tab === 'program' && (
        <>
          {programs.map((p) => (
            <section key={p.id} data-testid="program-card" className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{p.data.title}</h2>
                {p.data.active && <span className="rounded-lg bg-success/10 px-2 py-0.5 text-xs font-medium text-success">текущая</span>}
                <button className="btn-outline ml-auto" onClick={() => setProgram({ record: p })}>
                  <Pencil size={16} /> Изменить
                </button>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {p.data.days.map((d, i) => (
                  <div key={i} className="rounded-xl bg-slate-50 p-3">
                    <div className="mb-1.5 text-sm font-semibold">
                      {i + 1}. {d.title}
                    </div>
                    {d.groups.map((g) => (
                      <div key={g.name} className="flex justify-between gap-3 text-sm">
                        <span>
                          {g.name}
                          {g.exercises.length > 0 && <span className="block text-xs text-muted">{g.exercises.map((e) => e.name).join(', ')}</span>}
                        </span>
                        <span className="tabular-nums text-muted">{g.sets}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          ))}
          <button data-testid="program-add" className="btn-outline" onClick={() => setProgram({})}>
            <Plus size={16} /> Новая программа
          </button>
        </>
      )}

      {tab === 'exercises' && summary && (
        <section className="card p-4">
          {summary.last.length === 0 && <Empty>Рабочие веса появятся после первой тренировки с упражнениями.</Empty>}
          {known
            .filter((g) => g.exercises.some((e) => e.last))
            .map((g) => (
              <div key={g.group} className="mb-4 last:mb-0">
                <h2 className="mb-1 text-sm font-semibold">{g.group}</h2>
                <div className="divide-y divide-slate-100">
                  {g.exercises
                    .filter((e) => e.last)
                    .map((e) => (
                      <div key={e.name} className="flex flex-wrap items-baseline gap-x-3 py-1.5 text-sm">
                        <span className="min-w-0 flex-1">{e.name}</span>
                        <span className="tabular-nums">
                          {e.last!.weight > 0 ? `${num(e.last!.weight, 1)} кг × ${e.last!.reps}` : setsText(e.last!.sets)}
                        </span>
                        {e.last!.best > e.last!.weight && <span className="text-xs tabular-nums text-muted">лучший {num(e.last!.best, 1)} кг</span>}
                        <span className="text-xs text-muted">{humanDate(e.last!.date).split(' ').slice(0, 2).join(' ')}</span>
                      </div>
                    ))}
                </div>
              </div>
            ))}
        </section>
      )}

      {editing && (
        <WorkoutEditor date={editing.date} record={editing.record} planned={editing.planned} weights={weights} onClose={() => setEditing(null)} onSaved={() => void load()} />
      )}
      {program && <ProgramEditor record={program.record} onClose={() => setProgram(null)} onSaved={() => void load()} />}
    </div>
  )
}

function Tile({ value, title }: { value: string; title: string }) {
  return (
    <div className="card p-4">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted">{title}</div>
    </div>
  )
}
