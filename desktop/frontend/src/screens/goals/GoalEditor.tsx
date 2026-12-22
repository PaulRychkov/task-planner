import { useState } from 'react'
import { useAction } from '../../data/actions'
import { useDirtyGuard } from '../../nav/dirtyGuard'
import { wellness } from '../../wellness'
import type { Goal, GoalView } from '../../wellness'
import { Button, Field, Page, Select, TextArea, TextInput, toast } from '../../ui'
import { AREAS, METRICS, figureText, parseFigure } from './goalData'

interface GoalEditorProps {
  view?: GoalView
  onClose: () => void
}

const formOf = (g: Goal | undefined) => ({
  title: g?.title ?? '',
  area: g?.area ?? 'body',
  metric: g?.metric ?? '',
  unit: g?.unit ?? '',
  start: figureText(g?.start),
  current: figureText(g?.current),
  target: figureText(g?.target),
  deadline: g?.deadline ?? '',
  details: g?.details ?? '',
})

export default function GoalEditor({ view, onClose }: GoalEditorProps) {
  const g = view?.goal
  const [initial] = useState(() => formOf(g))
  const [form, setForm] = useState(initial)
  const { run, busy } = useAction()
  const guard = useDirtyGuard(JSON.stringify(form) !== JSON.stringify(initial), onClose)
  const change = (patch: Partial<typeof form>) => setForm((now) => ({ ...now, ...patch }))

  const pickMetric = (key: string) => {
    const m = METRICS.find((x) => x.key === key)
    change(m ? { metric: key, unit: m.unit, area: m.area } : { metric: key })
  }

  const save = async () => {
    const data: Goal = {
      title: form.title.trim(),
      area: form.area,
      metric: form.metric || undefined,
      unit: form.unit || undefined,
      start: parseFigure(form.start),
      current: parseFigure(form.current) ?? parseFigure(form.start),
      target: parseFigure(form.target),
      deadline: form.deadline || undefined,
      status: g?.status ?? 'active',
      author: g?.author ?? 'user',
      details: form.details || undefined,
      log: g?.log ?? [],
    }
    const saved = await run(() => (view ? wellness.update('goal', view.id, { data }) : wellness.create('goal', { data })), {
      fail: 'Не удалось сохранить цель',
    })
    if (!saved) return
    toast.show(view ? 'Цель сохранена' : 'Цель добавлена')
    onClose()
  }

  const figure = (label: string, value: string, testid: string, set: (value: string) => void) => (
    <Field label={label}>
      {(id) => <TextInput id={id} inputMode="decimal" value={value} data-testid={testid} onChange={(event) => set(event.target.value)} />}
    </Field>
  )

  return (
    <Page
      title={view ? 'Цель' : 'Новая цель'}
      onClose={guard.requestClose}
      testid="goal-editor"
      footer={
        <Button variant="primary" className="flex-1 md:flex-none" disabled={busy || form.title.trim() === ''} onClick={() => void save()} data-testid="goal-save">
          Сохранить
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Цель">
          {(id) => (
            <TextInput
              id={id}
              placeholder="Например: 10 % жира"
              value={form.title}
              data-testid="goal-title"
              onChange={(event) => change({ title: event.target.value })}
            />
          )}
        </Field>
        <Field label="Сфера">
          {(id) => (
            <Select id={id} value={form.area} data-testid="goal-area" onChange={(event) => change({ area: event.target.value })}>
              {AREAS.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Показатель" hint="Выбранный показатель обновляется сам по замерам и записям.">
          {(id) => (
            <Select id={id} value={form.metric} data-testid="goal-metric" onChange={(event) => pickMetric(event.target.value)}>
              <option value="">Нет, отмечу вручную</option>
              {METRICS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Единица измерения" hint="Например: кг, %, раз.">
          {(id) => <TextInput id={id} value={form.unit} data-testid="goal-unit" onChange={(event) => change({ unit: event.target.value })} />}
        </Field>
        <div className="grid grid-cols-3 gap-3">
          {figure('Было', form.start, 'goal-start', (start) => change({ start }))}
          {figure('Сейчас', form.current, 'goal-current', (current) => change({ current }))}
          {figure('Нужно', form.target, 'goal-target', (target) => change({ target }))}
        </div>
        <Field label="Срок">
          {(id) => <TextInput id={id} type="date" value={form.deadline} data-testid="goal-deadline" onChange={(event) => change({ deadline: event.target.value })} />}
        </Field>
        <Field label="Подробности">
          {(id) => <TextArea id={id} value={form.details} data-testid="goal-details" onChange={(event) => change({ details: event.target.value })} />}
        </Field>
      </div>
      {guard.dialog}
    </Page>
  )
}
