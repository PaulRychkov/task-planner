import { useEffect, useState } from 'react'
import { Check, Pencil, Trash2 } from 'lucide-react'
import { useAction } from '../../data/actions'
import { useMealsOn, useNutritionCatalog } from '../../data/queries'
import { num, wellness, clock } from '../../wellness'
import type { Meal, MealVerdict, NutrientDef, Nutrients, RecordRow } from '../../wellness'
import { Panel, StatTiles } from '../../components/wellness/blocks'
import { Button, Dialog, Disclosure, List, Notice, Page, Row, Section, toast } from '../../ui'
import { Facts } from './Facts'
import { MAIN_KEYS, fine, gramsText, itemAmount, kindTitle, macroShort } from './nutritionText'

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
    <List>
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

function VerdictCard({ id, sent }: { id: string; sent: MealVerdict | undefined }) {
  const { run, busy } = useAction()
  const send = (verdict: MealVerdict) => run(() => wellness.mealVerdict(id, verdict).then(() => true), { fail: 'Не удалось отправить оценку' })
  if (sent === 'right') {
    return (
      <p data-testid="meal-confirmed" className="flex items-center gap-2 rounded-2xl bg-tint px-4 py-3 text-body text-ink">
        <Check size={20} className="shrink-0 text-accent" aria-hidden />
        Порции подтверждены
      </p>
    )
  }
  return (
    <Panel testid="meal-verdict">
      <h2 className="text-section font-semibold">Порции верны?</h2>
      <p className="mt-1 text-secondary text-muted">{verdictText(sent)}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {VERDICTS.map((v) => (
          <Button
            key={v.value}
            variant={sent === v.value ? 'primary' : 'tonal'}
            className="px-2"
            disabled={busy || sent !== undefined}
            aria-pressed={sent === v.value}
            data-testid={`verdict-${v.value}`}
            onClick={() => void send(v.value)}
          >
            {v.label}
          </Button>
        ))}
      </div>
    </Panel>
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
      <div className="space-y-4">
        {meals.error && !meals.data && <Notice testid="load-error">Не удалось обновить приём пищи: {meals.error}</Notice>}
        {m.photo && <img src={m.photo} alt="" className="h-44 w-full rounded-2xl object-cover" />}
        <Panel testid="meal-summary">
          {when && <p className="text-secondary text-muted">{when}</p>}
          <p data-testid="meal-total" className="text-big font-semibold tabular-nums">
            {num(m.total.kcal)} ккал
          </p>
          <StatTiles
            className="mt-3"
            items={[
              { label: 'Белки', value: gramsText(m.total.protein) },
              { label: 'Жиры', value: gramsText(m.total.fat) },
              { label: 'Углеводы', value: gramsText(m.total.carbs) },
            ]}
          />
          {m.total.fiber > 0 && <p className="mt-2 text-secondary text-muted">Клетчатка {gramsText(m.total.fiber)}</p>}
        </Panel>
        {m.items.some((item) => item.estimated) && <VerdictCard id={live.id} sent={m.verdict?.value} />}
        <Section title="Состав" count={m.items.length} testid="meal-items">
          <List>
            {m.items.map((item, i) => (
              <Row
                key={`${item.name}-${i}`}
                testid="meal-item-row"
                title={item.name || 'Без названия'}
                secondary={<Facts items={[itemAmount(item), macroShort(item.nutrients, 1)]} />}
                value={<span className="tabular-nums text-ink2">{num(item.nutrients.kcal)} ккал</span>}
                wrap
              />
            ))}
            <Row testid="meal-sum" title="Итого" secondary={`${num(m.grams)} г`} value={<span className="tabular-nums text-ink2">{num(m.total.kcal)} ккал</span>} />
          </List>
        </Section>
        {m.score !== null && (
          <Panel testid="meal-score">
            <p className="text-section font-semibold">Польза {num(m.score)}</p>
            <p className="mt-1 text-secondary text-muted">{SCORE_ABOUT}</p>
          </Panel>
        )}
        {m.note && <p className="text-body text-muted">{m.note}</p>}
        {micro && (
          <Disclosure title="Витамины и минералы" testid="meal-micro">
            {catalog.data ? <MicroRows total={m.total} defs={catalog.data.nutrients} /> : <p className="text-body text-muted">Загружаем справочник.</p>}
          </Disclosure>
        )}
      </div>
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
