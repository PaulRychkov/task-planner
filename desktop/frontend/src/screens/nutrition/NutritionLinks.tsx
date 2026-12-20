import { List, Row, Section } from '../../ui'

export type NutritionPageName = 'diet' | 'dishes' | 'history' | 'food' | 'composition'

interface NutritionLinksProps {
  diet: boolean
  dishes: boolean
  composition: boolean
  onOpen: (page: NutritionPageName) => void
}

export function NutritionLinks({ diet, dishes, composition, onOpen }: NutritionLinksProps) {
  return (
    <Section testid="nutrition-links">
      <List>
        {diet && <Row testid="open-diet" title="Рацион" secondary="Что не хватает и чего слишком много" onPress={() => onOpen('diet')} chevron />}
        {composition && <Row testid="open-composition" title="Состав за день" secondary="Витамины и минералы" onPress={() => onOpen('composition')} chevron />}
        {dishes && <Row testid="open-dishes" title="Блюда" secondary="Частые и самые полезные" onPress={() => onOpen('dishes')} chevron />}
        <Row testid="open-history" title="История" secondary="Вся записанная еда по дням" onPress={() => onOpen('history')} chevron />
        <Row testid="open-food" title="Таблица продуктов" secondary="Калории и состав в 100 г" onPress={() => onOpen('food')} chevron />
      </List>
    </Section>
  )
}
