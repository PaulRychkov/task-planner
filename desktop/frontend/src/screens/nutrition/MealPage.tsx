import { useEffect, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { useAction } from '../../data/actions'
import { useMealsOn, useNutritionCatalog } from '../../data/queries'
import { num, wellness, clock } from '../../wellness'
import type { Meal, MealVerdict, NutrientDef, Nutrients, RecordRow } from '../../wellness'
import { Button, Dialog, Disclosure, List, Notice, Page, Row, Section, toast } from '../../ui'
import { MAIN_KEYS, fine, itemAmount, kindTitle, macroShort } from './nutritionText'

const VERDICTS: { value: MealVerdict; label: string }[] = [
  { value: 'lower', label: 'Меньше' },
  { value: 'higher', label: 'Больше' },
  { value: 'right', label: 'Верно' },
]

const SCORE_ABOUT = 'Плотность пользы на калорию: белок, клетчатка, витамины и минералы минус соль, сахар и насыщенные жиры.'

interface MealPageProps {
  record: RecordRow<Meal>
  micro: boolean
  onEdit: (record: RecordRow<Meal>) => void
  onClose: () => void
}

function MicroRows({ total, defs }: { total: Nutrients; defs: NutrientDef[] }) {
  const rest = defs.filter((d) => !MAIN_KEYS.includes(d.key) && (total[d.key] ?? 0) > 0)
  if (rest.length === 0) return <p className="text-body text-muted">Подробный состав для этого приёма пока неизвестен.</p>
  return (
    <List className="-mx-4 md:mx-0">
      {rest.map((d) => (
        <Row key={d.key} dense title={d.title} value={`${num(total[d.key], fine(total[d.key]))} ${d.unit}`} />
      ))}
    </List>
  )
}

function verdictText(sent: MealVerdict | undefined): string {
  if (sent) return 'Бот пересчитывает порции, новые числа появятся здесь.'
  return 'Граммы оценены на глаз. Сравните с тем, что было на тарелке, и бот пересчитает.'
}

function VerdictRow({ id, sent }: { id: string; sent: MealVerdict | undefined }) {
  const { run, busy } = useAction()
  const send = (verdict: MealVerdict) => run(() => wellness.mealVerdict(id, verdict).then(() => true), { fail: 'Не удалось отправить оценку' })
  if (sent === 'right') {
    return (
      <p data-testid="meal-confirmed" className="mt-2 text-secondary text-muted">
        Порции подтверждены
      </p>
    )
  }
  return (
    <Section title="Порции верны?" testid="meal-verdict" className="-mx-4 md:mx-0">
      <p className="px-4 pb-2 text-secondary text-muted md:px-0">{verdictText(sent)}</p>
      <div className="flex gap-2 px-4 md:px-0">
        {VERDICTS.map((v) => (
          <Button
            key={v.value}
            variant={sent === v.value ? 'primary' : 'tonal'}
            className="flex-1"
            disabled={busy || sent !== undefined}
            aria-pressed={sent === v.value}
            data-testid={`verdict-${v.value}`}
            onClick={() => void send(v.value)}
          >
            {v.label}
          </Button>
        ))}
      </div>
    </Section>
  )
}

export function MealPage({ record, micro, onEdit, onClose }: MealPageProps) {
  const meals = useMealsOn(record.date ?? '', record.date !== null)
  const catalog = useNutritionCatalog()
  const { run, busy } = useAction()
  const [deleting, setDeleting] = useState(false)
  const live = meals.data?.find((m) => m.id === record.id) ?? record
  const gone = meals.data !== undefined && !meals.data.some((m) => m.id === record.id)
  const m = live.data

  useEffect(() => {
    if (gone) onClose()
  }, [gone, onClose])

  const remove = async () => {
    setDeleting(false)
    const removed = await run(() => wellness.remove('meal', live.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    toast.show('Приём пищи удалён')
    onClose()
  }

  const when = [live.at ? clock(live.at) : '', kindTitle(m.kind)].filter(Boolean).join(' · ')
  const fibre = m.total.fiber ? ` · клетчатка ${num(m.total.fiber, 1)} г` : ''

  return (
    <Page
      title={m.title || 'Приём пищи'}
      onClose={onClose}
      testid="meal-page"
      footer={
        <>
          <Button variant="primary" icon={Pencil} className="flex-1 md:flex-none" onClick={() => onEdit(live)} data-testid="meal-edit">
            Изменить
          </Button>
          <Button variant="danger" icon={Trash2} disabled={busy} onClick={() => setDeleting(true)} data-testid="meal-remove">
            Удалить
          </Button>
        </>
      }
    >
      {meals.error && !meals.data && <Notice testid="load-error">Не удалось обновить приём пищи: {meals.error}</Notice>}
      {m.photo && <img src={m.photo} alt="" className="mb-4 h-44 w-full rounded-xl object-cover" />}
      <p className="text-secondary text-muted">{when}</p>
      <p data-testid="meal-total" className="text-big font-semibold tabular-nums">
        {num(m.total.kcal)} ккал
      </p>
      <p className="text-body text-ink2">
        {macroShort(m.total)}
        {fibre}
      </p>
      {m.items.some((item) => item.estimated) && <VerdictRow id={live.id} sent={m.verdict?.value} />}
      <Section title="Состав" count={m.items.length} testid="meal-items" className="-mx-4 md:mx-0">
        <List>
          {m.items.map((item, i) => (
            <Row
              key={`${item.name}-${i}`}
              testid="meal-item-row"
              title={item.name || 'Без названия'}
              secondary={`${itemAmount(item)} · ${macroShort(item.nutrients, 1)}`}
              value={`${num(item.nutrients.kcal)} ккал`}
              wrap
            />
          ))}
          <Row testid="meal-sum" title="Итого" secondary={`${num(m.grams)} г`} value={`${num(m.total.kcal)} ккал`} />
        </List>
      </Section>
      {m.score !== null && (
        <Section title="Польза" className="-mx-4 md:mx-0">
          <List>
            <Row testid="meal-score" title={`Польза ${num(m.score)}`} secondary={SCORE_ABOUT} wrap />
          </List>
        </Section>
      )}
      {m.note && <p className="mt-4 text-body text-muted">{m.note}</p>}
      {micro && (
        <div className="mt-4">
          <Disclosure title="Витамины и минералы" testid="meal-micro">
            {catalog.data ? <MicroRows total={m.total} defs={catalog.data.nutrients} /> : <p className="text-body text-muted">Загружаем справочник.</p>}
          </Disclosure>
        </div>
      )}
      {deleting && (
        <Dialog
          title="Удалить приём пищи?"
          testid="delete-dialog"
          onDismiss={() => setDeleting(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setDeleting(false), testid: 'delete-cancel' },
          ]}
        >
          Запись пропадёт из истории и из подсчёта за день.
        </Dialog>
      )}
    </Page>
  )
}
