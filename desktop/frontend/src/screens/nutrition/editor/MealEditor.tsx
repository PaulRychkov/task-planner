import { useCallback, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAction } from '../../../data/actions'
import { useDishes } from '../../../data/queries'
import { useDirtyGuard } from '../../../nav/dirtyGuard'
import { num, wellness } from '../../../wellness'
import type { DishView, FoodItem, Meal, RecordRow } from '../../../wellness'
import { Button, Dialog, Field, List, Notice, Page, Row, Section, Segmented, TextInput, toast } from '../../../ui'
import { MEAL_KINDS } from '../nutritionText'
import { FoodSearch } from './FoodSearch'
import { ItemFields } from './ItemFields'
import { blankItem, draftOf, editItem, itemOfFood, toMeal, type EditItem, type MealDraft } from './mealDraft'

interface MealEditorProps {
  date: string
  record?: RecordRow<Meal>
  preset?: DishView
  seed?: FoodItem
  onClose: () => void
  onSaved: () => void
}

const QUICK_SHOWN = 3

export default function MealEditor({ date, record, preset, seed, onClose, onSaved }: MealEditorProps) {
  const [initial] = useState(() => draftOf(record, preset, seed, date))
  const [draft, setDraft] = useState<MealDraft>(initial)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const quick = !record && !preset && !seed
  const dishes = useDishes('frequent', quick)
  const { run, busy } = useAction()
  const dirty = JSON.stringify(toMeal(draft, record)) !== JSON.stringify(toMeal(initial, record))
  const guard = useDirtyGuard(dirty, onClose)

  const change = (patch: Partial<MealDraft>) => setDraft((now) => ({ ...now, ...patch }))
  const addItem = useCallback((item: EditItem) => setDraft((now) => ({ ...now, items: [...now.items, item] })), [])
  const pickDish = (d: DishView) =>
    setDraft((now) => ({
      ...now,
      title: now.items.length === 0 ? d.title : `${now.title}, ${d.title}`,
      items: [...now.items, ...d.items.map(editItem)],
      photo: now.photo ?? d.photo,
    }))
  const updateItem = (next: EditItem) => setDraft((now) => ({ ...now, items: now.items.map((x) => (x.uid === next.uid ? next : x)) }))
  const removeItem = (uid: number) => setDraft((now) => ({ ...now, items: now.items.filter((x) => x.uid !== uid) }))

  const save = async () => {
    const input = toMeal(draft, record)
    const saved = await run(() => (record ? wellness.update('meal', record.id, input) : wellness.create('meal', input)), {
      fail: 'Не удалось сохранить',
    })
    if (!saved) return
    toast.show(record ? 'Приём пищи сохранён' : 'Еда записана')
    onSaved()
    onClose()
  }

  const remove = async () => {
    setDeleting(false)
    if (!record) return
    const removed = await run(() => wellness.remove('meal', record.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    toast.show('Приём пищи удалён')
    onSaved()
    onClose()
  }

  const frequent = (dishes.data ?? []).slice(0, QUICK_SHOWN)
  const empty = draft.items.length === 0
  const quickDishes = frequent.length > 0 && (
    <Section title="Из того, что уже ел" quiet testid="frequent-dishes">
      <List>
        {frequent.map((d) => (
          <Row key={d.title} testid="dish-pick" title={d.title} value={`${num(d.total.kcal)} ккал`} onPress={() => pickDish(d)} />
        ))}
      </List>
    </Section>
  )

  return (
    <Page
      title={record ? 'Приём пищи' : 'Добавить еду'}
      onClose={guard.requestClose}
      testid="meal-editor"
      footer={
        <>
          <Button
            variant="primary"
            className="flex-1 md:flex-none"
            disabled={busy || empty}
            onClick={() => void save()}
            data-testid="meal-save"
          >
            Сохранить
          </Button>
          {record && (
            <Button variant="danger" icon={Trash2} disabled={busy} onClick={() => setDeleting(true)} data-testid="meal-delete">
              Удалить
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {searchError && <Notice testid="form-error">{searchError}</Notice>}
        <Section title="Продукты" testid="meal-items">
          <div className="space-y-3">
            <FoodSearch onPick={(food) => addItem(editItem(itemOfFood(food)))} onFail={setSearchError} />
            {empty && quickDishes}
            {!empty && (
              <List>
                {draft.items.map((item) => (
                  <ItemFields key={item.uid} item={item} onChange={updateItem} onRemove={() => removeItem(item.uid)} />
                ))}
              </List>
            )}
            <Button variant="tonal" icon={Plus} onClick={() => addItem(blankItem())} data-testid="meal-item-add">
              Продукт вручную
            </Button>
            {!empty && quickDishes}
            {empty && <p className="text-secondary text-muted">Добавьте хотя бы один продукт, чтобы сохранить.</p>}
            <p className="text-secondary text-muted">Быстрее всего прислать фото или написать словами в чат бота: он сам разберёт продукты, граммы и состав.</p>
          </div>
        </Section>
        <Section title="Когда">
          <div className="space-y-3">
            <Segmented
              label="Приём пищи"
              value={draft.kind}
              options={MEAL_KINDS.map((k) => ({ value: k.key, label: k.title, testid: `kind-${k.key}` }))}
              onChange={(kind) => change({ kind })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field label="День">
                {(id) => (
                  <TextInput
                    id={id}
                    type="date"
                    value={draft.day}
                    data-testid="meal-day"
                    onChange={(event) => event.target.value && change({ day: event.target.value })}
                  />
                )}
              </Field>
              <Field label="Время">
                {(id) => <TextInput id={id} type="time" value={draft.time} data-testid="meal-time" onChange={(event) => change({ time: event.target.value })} />}
              </Field>
            </div>
          </div>
        </Section>
        <Field label="Название">
          {(id) => (
            <TextInput
              id={id}
              placeholder="По первым продуктам, если оставить пустым"
              value={draft.title}
              data-testid="meal-title"
              onChange={(event) => change({ title: event.target.value })}
            />
          )}
        </Field>
      </div>
      {guard.dialog}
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
