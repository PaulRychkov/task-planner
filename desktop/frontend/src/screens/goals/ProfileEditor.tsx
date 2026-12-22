import { useState } from 'react'
import { useAction } from '../../data/actions'
import { useDirtyGuard } from '../../nav/dirtyGuard'
import { wellness } from '../../wellness'
import type { Profile } from '../../wellness'
import { Button, Field, Segmented, Select, Sheet, TextInput, toast } from '../../ui'
import { UnitInput } from './UnitInput'
import { ACTIVITY } from './bodyData'
import { parseFigure } from './goalData'

const DEFAULT_ACTIVITY = 1.55

interface ProfileEditorProps {
  profile: Profile
  onClose: () => void
}

const fieldOf = (profile: Profile) => ({
  sex: profile.sex,
  born: profile.birth_date ?? '',
  height: profile.height ? String(profile.height) : '',
  activity: profile.activity || DEFAULT_ACTIVITY,
  water: profile.extra_water ? String(profile.extra_water) : '',
})

export function ProfileEditor({ profile, onClose }: ProfileEditorProps) {
  const [initial] = useState(() => fieldOf(profile))
  const [form, setForm] = useState(initial)
  const { run, busy } = useAction()
  const guard = useDirtyGuard(JSON.stringify(form) !== JSON.stringify(initial), onClose)
  const change = (patch: Partial<typeof form>) => setForm((now) => ({ ...now, ...patch }))

  const save = async () => {
    const data: Profile = {
      ...profile,
      sex: form.sex,
      birth_date: form.born || undefined,
      height: parseFigure(form.height) ?? undefined,
      activity: form.activity,
      extra_water: parseFigure(form.water) ?? undefined,
    }
    const saved = await run(() => wellness.create('profile', { data }), { fail: 'Не удалось сохранить' })
    if (!saved) return
    toast.show('Данные сохранены')
    onClose()
  }

  return (
    <Sheet
      title="Данные для расчётов"
      size="form"
      onClose={guard.requestClose}
      testid="profile-sheet"
      footer={
        <Button variant="primary" block disabled={busy} onClick={() => void save()} data-testid="profile-save">
          Сохранить
        </Button>
      }
    >
      <div className="space-y-4 px-4 pb-4 pt-3 md:px-6">
        <div>
          <p className="mb-1 text-secondary font-medium text-ink">Пол</p>
          <Segmented
            label="Пол"
            value={form.sex}
            options={[
              { value: 'male', label: 'Мужчина', testid: 'sex-male' },
              { value: 'female', label: 'Женщина', testid: 'sex-female' },
            ]}
            onChange={(sex) => change({ sex })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Дата рождения">
            {(id) => <TextInput id={id} type="date" value={form.born} data-testid="profile-born" onChange={(event) => change({ born: event.target.value })} />}
          </Field>
          <Field label="Рост">
            {(id) => <UnitInput id={id} unit="см" value={form.height} data-testid="profile-height" onChange={(event) => change({ height: event.target.value })} />}
          </Field>
        </div>
        <Field label="Активность">
          {(id) => (
            <Select id={id} value={form.activity} data-testid="profile-activity" onChange={(event) => change({ activity: Number(event.target.value) })}>
              {ACTIVITY.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Вода от креатина" hint="Рост из Mi Fitness подставляется сам, если здесь пусто.">
          {(id) => <UnitInput id={id} unit="кг" value={form.water} data-testid="profile-water" onChange={(event) => change({ water: event.target.value })} />}
        </Field>
      </div>
      {guard.dialog}
    </Sheet>
  )
}
