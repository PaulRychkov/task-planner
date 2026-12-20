import { useState } from 'react'
import { Notice, Page } from '../../ui'
import type { FoodItem } from '../../wellness'
import { FoodSearch } from './editor/FoodSearch'
import { itemOfFood } from './editor/mealDraft'

interface FoodTablePageProps {
  onPick: (item: FoodItem) => void
  onClose: () => void
}

export function FoodTablePage({ onPick, onClose }: FoodTablePageProps) {
  const [error, setError] = useState<string | null>(null)
  return (
    <Page title="Таблица продуктов" onClose={onClose} testid="food-table-page">
      <div className="space-y-4">
        {error && <Notice testid="form-error">{error}</Notice>}
        <p className="text-body text-muted">Введите название, чтобы увидеть калории и белки, жиры и углеводы в 100 г. Нажмите на продукт, чтобы записать его в приём пищи.</p>
        <FoodSearch onPick={(food) => onPick(itemOfFood(food))} onFail={setError} placeholder="Например, гречка или творог" />
      </div>
    </Page>
  )
}
