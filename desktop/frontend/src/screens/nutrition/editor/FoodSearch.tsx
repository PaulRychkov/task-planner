import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { errorText } from '../../../lib/errors'
import { wellness } from '../../../wellness'
import type { FoodHit } from '../../../wellness'
import { List, Row, TextInput } from '../../../ui'
import { macroLine } from '../nutritionText'

const PAUSE_MS = 200
const SHOWN = 8
const MIN_QUERY = 2

interface FoodSearchProps {
  onPick: (food: FoodHit) => void
  onFail: (text: string | null) => void
  placeholder?: string
}

export function FoodSearch({ onPick, onFail, placeholder = 'Найти продукт: гречка, банан' }: FoodSearchProps) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<FoodHit[]>([])
  const [searched, setSearched] = useState('')

  useEffect(() => {
    const query = text.trim()
    if (query.length < MIN_QUERY) {
      setFound([])
      setSearched('')
      return
    }
    let live = true
    const timer = setTimeout(() => {
      wellness
        .foods(query, SHOWN)
        .then((list) => {
          if (!live) return
          onFail(null)
          setFound(list)
          setSearched(query)
        })
        .catch((e) => live && onFail(errorText(e)))
    }, PAUSE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [text, onFail])

  const pick = (food: FoodHit) => {
    onPick(food)
    setText('')
  }

  return (
    <div>
      <div className="relative">
        <Search size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <TextInput
          aria-label="Поиск продукта"
          data-testid="food-search"
          className="pl-10"
          placeholder={placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {found.length > 0 && (
        <div className="-mx-4 mt-2 md:mx-0">
          <List testid="food-hits">
            {found.map((food) => (
              <Row
                key={food.id}
                testid="food-hit"
                title={food.name}
                secondary={`${macroLine(food.per_100)} в 100 г`}
                wrap
                onPress={() => pick(food)}
              />
            ))}
          </List>
        </div>
      )}
      {found.length === 0 && searched !== '' && (
        <p data-testid="food-none" className="mt-2 text-secondary text-muted">
          Такого продукта в таблице нет. Добавьте его вручную.
        </p>
      )}
    </div>
  )
}
