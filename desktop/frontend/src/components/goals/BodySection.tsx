import { useCallback, useEffect, useState } from 'react'
import { Plus, UserRound } from 'lucide-react'
import { humanDate, todayISO } from '../../lib/dates'
import { atTime, clock, num, wellness } from '../../wellness'
import type { BodyMetric, BodyPoint, BodySummary, Profile } from '../../wellness'
import { Chip, Empty, Fail, failText, Modal } from '../wellness/ui'

const SERIES: { key: string; title: string; unit: string }[] = [
  { key: 'weight', title: 'Вес', unit: 'кг' },
  { key: 'fat', title: 'Жир', unit: '%' },
  { key: 'lean', title: 'Сухая масса', unit: 'кг' },
  { key: 'resting_hr', title: 'Пульс покоя', unit: '' },
]

const ACTIVITY: { value: number; title: string }[] = [
  { value: 1.375, title: '1–2 тренировки в неделю' },
  { value: 1.55, title: '3–5 тренировок в неделю' },
  { value: 1.725, title: '6–7 тренировок в неделю' },
  { value: 1.9, title: 'Тяжёлый труд и спорт' },
]

const W = 600
const H = 150
const PAD = 12

const shortDay = (iso: string) => {
  const d = new Date(iso)
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

function Line({ points, unit }: { points: BodyPoint[]; unit: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const times = points.map((p) => Date.parse(p.at))
  const values = points.map((p) => p.value)
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(high - low, 1)
  const x = (i: number) => PAD + ((times[i] - t0) / Math.max(1, t1 - t0)) * (W - 2 * PAD)
  const y = (i: number) => H - PAD - ((values[i] - low) / span) * (H - 2 * PAD)
  const nearest = (clientX: number, box: DOMRect) => {
    const at = ((clientX - box.left) / box.width) * W
    return points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0)
  }
  const at = hover ?? points.length - 1
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs tabular-nums text-muted">
        <span>
          {shortDay(points[0].at)} – {shortDay(points[points.length - 1].at)}
        </span>
        <span>
          {shortDay(points[at].at)}: <b className="text-ink">{num(points[at].value, 1)}</b> {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        onPointerMove={(e) => setHover(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
        onPointerLeave={() => setHover(null)}
      >
        <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} className="stroke-slate-200" />
        <polyline points={points.map((_, i) => `${x(i)},${y(i)}`).join(' ')} className="fill-none stroke-primary" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(at)} cy={y(at)} r={4.5} className="fill-primary stroke-white" strokeWidth={2} />
      </svg>
    </div>
  )
}

function Figure({ label, value, onChange, testid }: { label: string; value: string; onChange: (v: string) => void; testid?: string }) {
  return (
    <label>
      <span className="label">{label}</span>
      <input data-testid={testid} className="input tabular-nums" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

const parse = (text: string) => Number(text.replace(',', '.')) || undefined

function MeasureEditor({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [date, setDate] = useState(todayISO())
  const [time, setTime] = useState(clock(new Date().toISOString()))
  const [weight, setWeight] = useState('')
  const [fat, setFat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    const data: BodyMetric = { weight: parse(weight), fat: parse(fat), source: 'app' }
    try {
      await wellness.create('body', { date, at: atTime(date, time), data })
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
    }
  }
  return (
    <Modal
      title="Новое измерение"
      onClose={onClose}
      footer={
        <button data-testid="measure-save" className="btn-primary" disabled={!parse(weight) && !parse(fat)} onClick={() => void save()}>
          Сохранить
        </button>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        <div className="grid grid-cols-2 gap-3">
          <Figure testid="measure-weight" label="Вес, кг" value={weight} onChange={setWeight} />
          <Figure testid="measure-fat" label="Жир, %" value={fat} onChange={setFat} />
          <label>
            <span className="label">День</span>
            <input type="date" className="input" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <label>
            <span className="label">Время</span>
            <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
      </div>
    </Modal>
  )
}

function ProfileEditor({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: () => void }) {
  const [sex, setSex] = useState(profile.sex)
  const [born, setBorn] = useState(profile.birth_date ?? '')
  const [height, setHeight] = useState(profile.height ? String(profile.height) : '')
  const [activity, setActivity] = useState(profile.activity || 1.55)
  const [water, setWater] = useState(profile.extra_water ? String(profile.extra_water) : '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    const data: Profile = { ...profile, sex, birth_date: born || undefined, height: parse(height), activity, extra_water: parse(water) }
    try {
      await wellness.create('profile', { data })
      onSaved()
      onClose()
    } catch (e) {
      setError(failText(e))
    }
  }
  return (
    <Modal
      title="Данные для расчётов"
      onClose={onClose}
      footer={
        <button data-testid="profile-save" className="btn-primary" onClick={() => void save()}>
          Сохранить
        </button>
      }
    >
      <div className="space-y-4">
        <Fail text={error} />
        <div className="flex gap-1.5">
          <Chip on={sex === 'male'} onClick={() => setSex('male')}>
            Мужчина
          </Chip>
          <Chip on={sex === 'female'} onClick={() => setSex('female')}>
            Женщина
          </Chip>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">Дата рождения</span>
            <input type="date" className="input" value={born} onChange={(e) => setBorn(e.target.value)} />
          </label>
          <Figure label="Рост, см" value={height} onChange={setHeight} />
          <Figure label="Вода от креатина, кг" value={water} onChange={setWater} />
        </div>
        <label className="block">
          <span className="label">Активность</span>
          <select className="input" value={activity} onChange={(e) => setActivity(Number(e.target.value))}>
            {ACTIVITY.map((a) => (
              <option key={a.value} value={a.value}>
                {a.title}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-muted">Рост из Mi Fitness подставляется сам, если здесь пусто.</p>
      </div>
    </Modal>
  )
}

function Tile({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{title}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  )
}

const measuredOn = (p: BodyPoint | null) => (p ? humanDate(p.at.slice(0, 10)).split(' ').slice(0, 2).join(' ') : undefined)

export default function BodySection({ onChanged }: { onChanged: () => void }) {
  const [body, setBody] = useState<BodySummary | null>(null)
  const [series, setSeries] = useState('weight')
  const [open, setOpen] = useState<'' | 'measure' | 'profile'>('')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setBody(await wellness.body())
      setError(null)
    } catch (e) {
      setError(failText(e))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const saved = () => {
    void load()
    onChanged()
  }
  const known = SERIES.filter((s) => (body?.history[s.key]?.length ?? 0) > 0)
  const current = known.find((s) => s.key === series) ?? known[0]
  const points = current ? body!.history[current.key] : []

  return (
    <section data-testid="body-section" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <h2 className="text-lg font-semibold">Тело</h2>
        <button className="btn-ghost ml-auto" onClick={() => setOpen('profile')}>
          <UserRound size={16} /> Данные
        </button>
        <button data-testid="measure-add" className="btn-outline" onClick={() => setOpen('measure')}>
          <Plus size={16} /> Измерение
        </button>
      </div>
      <Fail text={error} />
      {body && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile
              title="Вес"
              value={body.weight ? `${num(body.weight.value, 1)} кг` : 'нет'}
              hint={body.weekly_trend !== null ? `${body.weekly_trend > 0 ? '+' : ''}${num(body.weekly_trend, 2)} кг за неделю` : measuredOn(body.weight)}
            />
            <Tile title="Жир" value={body.fat ? `${num(body.fat.value, 1)}%` : 'нет'} hint={body.fat_mass > 0 ? `${num(body.fat_mass, 1)} кг жира` : undefined} />
            <Tile
              title="Сухая масса"
              value={body.dry_lean > 0 ? `${num(body.dry_lean, 1)} кг` : 'нет'}
              hint={body.profile.extra_water ? `без ${num(body.profile.extra_water, 1)} кг воды от креатина` : undefined}
            />
            <Tile title="Расход в день" value={body.tdee > 0 ? `${num(body.tdee)} ккал` : 'нет'} hint={body.bmr > 0 ? `обмен ${num(body.bmr)} ккал` : undefined} />
          </div>
          <div className="card p-4">
            {known.length === 0 && <Empty>Измерения придут из Mi Fitness через телефон или добавь своё.</Empty>}
            {current && (
              <>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {known.map((s) => (
                    <Chip key={s.key} on={s.key === current.key} onClick={() => setSeries(s.key)}>
                      {s.title}
                    </Chip>
                  ))}
                </div>
                {points.length > 1 ? (
                  <Line key={current.key} points={points} unit={current.unit} />
                ) : (
                  <p className="text-sm text-muted">
                    Одно измерение, {measuredOn(points[0])}: {num(points[0].value, 1)} {current.unit}. График появится со второго.
                  </p>
                )}
              </>
            )}
          </div>
        </>
      )}
      {open === 'measure' && <MeasureEditor onClose={() => setOpen('')} onSaved={saved} />}
      {open === 'profile' && body && <ProfileEditor profile={body.profile} onClose={() => setOpen('')} onSaved={saved} />}
    </section>
  )
}
