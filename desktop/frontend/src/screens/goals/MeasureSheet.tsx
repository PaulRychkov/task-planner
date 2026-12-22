import { useState } from 'react'
import { useAction } from '../../data/actions'
import { useDirtyGuard } from '../../nav/dirtyGuard'
import { todayISO } from '../../lib/dates'
import { atTime, clock, wellness } from '../../wellness'
import type { BodyMetric } from '../../wellness'
import { Button, Field, Sheet, TextInput, toast } from '../../ui'
import { UnitInput } from './UnitInput'
import { parseFigure } from './goalData'

export default function MeasureSheet({ onClose }: { onClose: () => void }) {
  const [date, setDate] = useState(todayISO)
  const [time, setTime] = useState(() => clock(new Date().toISOString()))
  const [weight, setWeight] = useState('')
  const [fat, setFat] = useState('')
  const { run, busy } = useAction()
  const empty = parseFigure(weight) === null && parseFigure(fat) === null
  const guard = useDirtyGuard(weight !== '' || fat !== '', onClose)

  const save = async () => {
    const data: BodyMetric = { source: 'app' }
    const w = parseFigure(weight)
    const f = parseFigure(fat)
    if (w !== null) data.weight = w
    if (f !== null) data.fat = f
    const saved = await run(() => wellness.create('body', { date, at: atTime(date, time), data }), { fail: 'Не удалось записать замер' })
    if (!saved) return
    toast.show('Замер записан')
    onClose()
  }

  return (
    <Sheet
      title="Новый замер"
      size="form"
      onClose={guard.requestClose}
      testid="measure-sheet"
      footer={
        <Button variant="primary" block disabled={busy || empty} onClick={() => void save()} data-testid="measure-save">
          Сохранить
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 px-4 pb-4 pt-3 md:px-6">
        <Field label="Вес">
          {(id) => <UnitInput id={id} unit="кг" value={weight} data-testid="measure-weight" onChange={(event) => setWeight(event.target.value)} />}
        </Field>
        <Field label="Жир">
          {(id) => <UnitInput id={id} unit="%" value={fat} data-testid="measure-fat" onChange={(event) => setFat(event.target.value)} />}
        </Field>
        <Field label="День">
          {(id) => (
            <TextInput id={id} type="date" value={date} data-testid="measure-day" onChange={(event) => event.target.value && setDate(event.target.value)} />
          )}
        </Field>
        <Field label="Время">
          {(id) => <TextInput id={id} type="time" value={time} data-testid="measure-time" onChange={(event) => setTime(event.target.value)} />}
        </Field>
      </div>
      {guard.dialog}
    </Sheet>
  )
}
