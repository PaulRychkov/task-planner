import { ChartPie, ChefHat, History, Salad, Table2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { List, Row, Section, useDesktop } from '../../ui'

export type NutritionPageName = 'diet' | 'dishes' | 'history' | 'food' | 'composition'

interface NutritionLinksProps {
  diet: boolean
  dishes: boolean
  composition: boolean
  onOpen: (page: NutritionPageName) => void
}

interface LinkItem {
  page: NutritionPageName
  testid: string
  icon: LucideIcon
  title: string
  short: string
  about: string
  shown: boolean
}

export function NutritionLinks({ diet, dishes, composition, onOpen }: NutritionLinksProps) {
  const desktop = useDesktop()
  const all: LinkItem[] = [
    { page: 'diet', testid: 'open-diet', icon: Salad, title: 'Рацион', short: 'Рацион', about: 'Что не хватает и чего слишком много', shown: diet },
    { page: 'composition', testid: 'open-composition', icon: ChartPie, title: 'Состав за день', short: 'Состав', about: 'Витамины и минералы', shown: composition },
    { page: 'dishes', testid: 'open-dishes', icon: ChefHat, title: 'Блюда', short: 'Блюда', about: 'Частые и самые полезные', shown: dishes },
    { page: 'history', testid: 'open-history', icon: History, title: 'История', short: 'История', about: 'Вся записанная еда по дням', shown: true },
    { page: 'food', testid: 'open-food', icon: Table2, title: 'Таблица продуктов', short: 'Продукты', about: 'Калории и состав в 100 г', shown: true },
  ]
  const items = all.filter((item) => item.shown)

  if (!desktop) {
    return (
      <Section testid="nutrition-links">
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.page}>
              <button
                type="button"
                data-testid={item.testid}
                onClick={() => onOpen(item.page)}
                className="inline-flex min-h-control items-center gap-2 rounded-xl border border-hairline bg-surface px-4 text-body text-ink transition-colors active:bg-tint"
              >
                <item.icon size={20} className="shrink-0 text-accent" aria-hidden />
                {item.short}
              </button>
            </li>
          ))}
        </ul>
      </Section>
    )
  }

  return (
    <Section testid="nutrition-links">
      <List>
        {items.map((item) => (
          <Row
            key={item.page}
            testid={item.testid}
            leading={<item.icon size={20} className="text-accent" aria-hidden />}
            title={item.title}
            secondary={item.about}
            onPress={() => onOpen(item.page)}
            chevron
          />
        ))}
      </List>
    </Section>
  )
}
