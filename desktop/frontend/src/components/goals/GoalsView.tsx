import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { humanDate } from '../../lib/dates'
import { clock, num, plural, wellness } from '../../wellness'
import type { Goal, GoalView } from '../../wellness'
import type { FeatureSwitches } from '../../features'
import { Bar, Chip, Empty, Fail, failText, Modal } from '../wellness/ui'
import BodySection from './BodySection'

const AREAS: { key: string; title: string }[] = [
  { key: 'body', title: 'Тело' },
  { key: 'sport', title: 'Спорт' },
  { key: 'nutrition', title: 'Питание' },
  { key: 'day', title: 'Режим дня' },
  { key: 'work', title: 'Работа' },
  { key: 'other', title: 'Другое' },
]

const METRICS: { key: string; title: string; unit: string; area: string }[] = [
  { key: 'body.weight', title: 'Вес', unit: 'кг', area: 'body' },
  { key: 'body.fat', title: 'Жир', unit: '%', area: 'body' },
  { key: 'body.lean', title: 'Сухая масса', unit: 'кг', area: 'body' },
  { key: 'sport.workouts_week', title: 'Тренировок за 7 дней', unit: '', area: 'sport' },
  { key: 'nutrition.kcal', title: 'Калорий в день', unit: 'ккал', area: 'nutrition' },
  { key: 'nutrition.protein', title: 'Белка в день', unit: 'г', area: 'nutrition' },
  { key: 'nutrition.fiber', title: 'Клетчатки в день', unit: 'г', area: 'nutrition' },
  { key: 'nutrition.salt', title: 'Соли в день', unit: 'г', area: 'nutrition' },
]

const areaTitle = (key: string) => AREAS.find((a) => a.key === key)?.title ?? 'Другое'
const day = (iso: string) => humanDate(iso.slice(0, 10)).split(' ').slice(0, 2).join(' ')

function parse(text: string): number | null {
  const v = Number(text.replace(',', '.'))
  return text.trim() === '' || Number.isNaN(v) ? null : v
}

const shown = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))

function GoalEditor({ view, onClose, onSaved }: { view?: GoalView; onClose: () => void; onSaved: () => void }) {
  const g = view?.goal
  const [title, setTitle] = useState(g?.title ?? '')
  const [area, setArea] = useState(g?.area ?? 'body')
  const [metric, setMetric] = useState(g?.metric ?? '')
  const [unit, setUnit] = useState(g?.unit ?? '')
  const [start, setStart] = useState(shown(g?.start))
  const [current, setCurrent] = useState(shown(g?.current))
  const [target, setTarget] = useState(shown(g?.target))
  const [deadline, setDeadline] = useState(g?.deadline ?? '')
  const [details, setDetails] = useState(g?.details ?? '')
  const [error, setError] = useState<string | null>(null)

  const pickMetric = (key: string) => {
    setMetric(key)
    const m = METRICS.find((x) => x.key === key)
    if (!m) return
    setUnit(m.unit)
    setArea(m.area)
  }
  const save = async () => {
    const data: Goal = {
      title,
      area,
      metric: metric || undefined,
      unit: unit || undefined,
      start: parse(start),
      current: parse(current) ?? parse(start),
      target: parse(target),
      deadline: deadline || undefined,
      status: g?.status ?? 'active',
      author: g?.author ?? 'user',
      details: details || undefined,
      log: g?.log ?? [],
    }
    try {
      if (view) await wellness.update('goal', view.id, { data })
      else await wellness.create('goal', { data })
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
    }
  }
  const figure = (label: string, value: string, set: (v: string) => void) => (
    <label>
      <span className="label">{label}</span>
      <input className="input tabular-nums" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  )
  return (
    <Modal
      title={view ? 'Цель' : 'Новая цель'}
      onClose={onClose}
      footer={
        <>
          <button data-testid="goal-save" className="btn-primary" disabled={title.trim() === ''} onClick={() => void save()}>
            Сохранить
          </button>
          <button className="btn-ghost" onClick={onClose}>
            Отмена
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        <label className="block">
          <span className="label">Цель</span>
          <input data-testid="goal-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: 10% жира" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {AREAS.map((a) => (
            <Chip key={a.key} on={area === a.key} onClick={() => setArea(a.key)}>
              {a.title}
            </Chip>
          ))}
        </div>
        <label className="block">
          <span className="label">Показатель, который считается сам</span>
          <select className="input" value={metric} onChange={(e) => pickMetric(e.target.value)}>
            <option value="">Нет, отмечу вручную</option>
            {METRICS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {figure('Было', start, setStart)}
          {figure('Сейчас', current, setCurrent)}
          {figure('Нужно', target, setTarget)}
          <label>
            <span className="label">Единица</span>
            <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="label">Срок</span>
          <input type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Подробности</span>
          <textarea className="input min-h-[80px]" value={details} onChange={(e) => setDetails(e.target.value)} />
        </label>
      </div>
    </Modal>
  )
}

function Journal({ goal }: { goal: Goal }) {
  const [open, setOpen] = useState(false)
  if (goal.log.length === 0) return null
  return (
    <div className="mt-3">
      <button data-testid="goal-log" className="flex items-center gap-1 text-xs font-medium text-muted hover:text-ink" onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {goal.log.length} {plural(goal.log.length, 'запись', 'записи', 'записей')}
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5 border-l-2 border-slate-100 pl-3 text-sm">
          {[...goal.log].reverse().map((n, i) => (
            <li key={i}>
              <span className="text-xs text-muted">
                {day(n.at)}, {clock(n.at)}
                {n.by === 'bot' && ' · бот'}
              </span>
              <div>
                {n.text}
                {n.value !== undefined && n.value !== null && <b className="tabular-nums"> {num(n.value, 1)} {goal.unit}</b>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function GoalCard({ view, onEdit, onChanged, onError }: { view: GoalView; onEdit: () => void; onChanged: () => void; onError: (text: string) => void }) {
  const g = view.goal
  const active = g.status === 'active'
  const run = (action: () => Promise<unknown>) => action().then(onChanged, (e) => onError(failText(e)))
  const setStatus = (status: Goal['status']) => void run(() => wellness.update('goal', view.id, { data: { ...g, status } }))
  return (
    <article data-testid="goal-card" className={`card p-4 ${active ? '' : 'opacity-70'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className={`font-semibold ${g.status === 'dropped' ? 'line-through' : ''}`}>{g.title}</h3>
        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs text-muted">{areaTitle(g.area)}</span>
        {g.status === 'done' && <span className="rounded-lg bg-success/10 px-2 py-0.5 text-xs font-medium text-success">достигнута</span>}
        {g.author === 'bot' && <span className="text-xs text-muted">записал бот</span>}
        <span className="ml-auto flex gap-1">
          {active ? (
            <>
              <button className="btn-ghost px-2 py-1" onClick={() => setStatus('done')} aria-label="Достигнута">
                <Check size={16} />
              </button>
              <button className="btn-ghost px-2 py-1" onClick={() => setStatus('dropped')} aria-label="Больше не нужна">
                <X size={16} />
              </button>
              <button className="btn-ghost px-2 py-1" onClick={onEdit} aria-label="Изменить цель">
                <Pencil size={16} />
              </button>
            </>
          ) : (
            <>
              <button className="btn-ghost px-2 py-1" onClick={() => setStatus('active')} aria-label="Вернуть">
                <RotateCcw size={16} />
              </button>
              <button className="btn-ghost px-2 py-1 hover:text-danger" onClick={() => void run(() => wellness.remove('goal', view.id))} aria-label="Удалить цель">
                <Trash2 size={16} />
              </button>
            </>
          )}
        </span>
      </div>
      {g.target !== null && g.target !== undefined && (
        <div className="mt-3">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm tabular-nums">
            <span className="text-muted">{g.start !== null && g.start !== undefined ? `${num(g.start, 1)} ${g.unit ?? ''}` : ''}</span>
            <span className="text-lg font-semibold">
              {g.current !== null && g.current !== undefined ? num(g.current, 1) : '?'} {g.unit}
            </span>
            <span className="text-muted">
              цель {num(g.target, 1)} {g.unit}
            </span>
          </div>
          {view.progress !== null && <Bar value={view.progress} target={1} tone={view.progress >= 1 ? 'ok' : 'plain'} />}
        </div>
      )}
      {(g.deadline || g.details) && (
        <p className="mt-2 whitespace-pre-line text-sm text-muted">
          {g.deadline && `До ${humanDate(g.deadline)}${active && view.days_left !== null && view.days_left >= 0 ? `, осталось ${view.days_left} ${plural(view.days_left, 'день', 'дня', 'дней')}` : ''}. `}
          {g.details}
        </p>
      )}
      <Journal goal={g} />
    </article>
  )
}

export default function GoalsView({ features }: { features: FeatureSwitches }) {
  const [goals, setGoals] = useState<GoalView[] | null>(null)
  const [editing, setEditing] = useState<{ view?: GoalView } | null>(null)
  const [closed, setClosed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const withGoals = features.on('goals')

  const load = useCallback(async () => {
    if (!withGoals) return
    try {
      setGoals(await wellness.goals())
      setError(null)
    } catch (e) {
      setError(failText(e))
    }
  }, [withGoals])

  useEffect(() => {
    void load()
  }, [load])

  const active = goals?.filter((g) => g.goal.status === 'active') ?? []
  const past = goals?.filter((g) => g.goal.status !== 'active') ?? []
  const card = (g: GoalView) => <GoalCard key={g.id} view={g} onEdit={() => setEditing({ view: g })} onChanged={() => void load()} onError={setError} />

  return (
    <div data-testid="goals-view" className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      {withGoals && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold">Цели</h1>
            <button data-testid="goal-add" className="btn-primary ml-auto" onClick={() => setEditing({})}>
              <Plus size={16} /> Цель
            </button>
          </div>
          <Fail text={error} />
          {goals && active.length === 0 && <Empty>Целей пока нет. Добавь кнопкой вверху или скажи боту, он запишет.</Empty>}
          {active.map(card)}
          {past.length > 0 && (
            <button className="flex items-center gap-1 text-sm font-medium text-muted hover:text-ink" onClick={() => setClosed(!closed)}>
              {closed ? <ChevronDown size={16} /> : <ChevronRight size={16} />} Закрытые: {past.length}
            </button>
          )}
          {closed && past.map(card)}
        </>
      )}
      {features.on('body') && <BodySection onChanged={() => void load()} />}
      {editing && <GoalEditor view={editing.view} onClose={() => setEditing(null)} onSaved={() => void load()} />}
    </div>
  )
}
