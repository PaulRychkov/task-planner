import { useState } from 'react'
import { Star } from 'lucide-react'
import { useAction } from '../../data/actions'
import { useDishes, useNutritionCatalog } from '../../data/queries'
import { plural, wellness } from '../../wellness'
import type { DishView } from '../../wellness'
import { Await, Empty, Field, List, Page, Row, Select, cn } from '../../ui'
import { DishSheet } from './DishSheet'
import { figureOf, macroLine } from './nutritionText'

const DEFAULT_ORDER = 'frequent'

interface DishesPageProps {
  micro: boolean
  onEat: (dish: DishView) => void
  onClose: () => void
}

function StarButton({ dish, busy, onPress }: { dish: DishView; busy: boolean; onPress: () => void }) {
  const label = dish.saved ? 'Убрать из избранного' : 'В избранное'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={busy}
      data-testid="dish-star"
      onClick={onPress}
      className={cn(
        'mr-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl active:bg-fill hover:bg-fill disabled:pointer-events-none md:h-9 md:w-9',
        dish.saved ? 'text-accent' : 'text-muted',
      )}
    >
      <Star size={24} fill={dish.saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

function secondaryOf(dish: DishView, order: string): string {
  const figure = figureOf(dish, order)
  const times = dish.times > 0 ? `${dish.times} ${plural(dish.times, 'раз', 'раза', 'раз')}` : ''
  return [figure, macroLine(dish.total), times].filter(Boolean).join(' · ')
}

export function DishesPage({ micro, onEat, onClose }: DishesPageProps) {
  const [order, setOrder] = useState(DEFAULT_ORDER)
  const [open, setOpen] = useState<DishView | null>(null)
  const dishes = useDishes(order)
  const catalog = useNutritionCatalog()
  const { run, busy } = useAction()
  const orders = catalog.data?.orders ?? []

  const toggle = async (d: DishView): Promise<boolean> => {
    if (d.saved) await wellness.remove('dish', d.saved)
    else await wellness.create('dish', { data: { title: d.title, items: d.items, photo: d.photo, total: {}, grams: 0 } })
    return true
  }
  const star = (d: DishView) => run(() => toggle(d), { fail: 'Не удалось изменить избранное' })

  return (
    <Page title="Блюда" onClose={onClose} testid="dishes-page">
      {orders.length > 0 && (
        <Field label="Порядок" hint={orders.find((o) => o.key === order)?.about}>
          {(id) => (
            <Select id={id} value={order} data-testid="dish-order" onChange={(event) => setOrder(event.target.value)}>
              {orders.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.title}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <div className="-mx-4 mt-4 md:mx-0">
        <Await resource={dishes} rows={5}>
          {(list) =>
            list.length === 0 ? (
              <Empty testid="dishes-empty" title="Блюд пока нет">
                Они появятся из записанной еды.
              </Empty>
            ) : (
              <List testid="dish-list">
                {list.map((d) => (
                  <Row
                    key={d.title}
                    testid="dish-card"
                    title={d.title}
                    secondary={secondaryOf(d, order)}
                    wrap
                    onPress={() => setOpen(d)}
                    trailing={<StarButton dish={d} busy={busy} onPress={() => void star(d)} />}
                  />
                ))}
              </List>
            )
          }
        </Await>
      </div>
      {open && (
        <DishSheet
          dish={open}
          micro={micro}
          onEat={() => {
            const dish = open
            setOpen(null)
            onEat(dish)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </Page>
  )
}
