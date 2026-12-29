import { ChevronRight } from 'lucide-react'
import { cn } from '../../ui'
import { num } from '../../wellness'
import type { BodySummary } from '../../wellness'
import { dateOf } from './BodyChart'
import { changeText, weeklyChange } from './bodyData'

interface Tile {
  key: string
  testid: string
  label: string
  value: string
  note?: string
  onPress?: () => void
}

function tilesOf(body: BodySummary, onExpense: () => void): Tile[] {
  const tiles: Tile[] = []
  if (body.fat) {
    tiles.push({
      key: 'fat',
      testid: 'body-fat',
      label: 'Жир',
      value: `${num(body.fat.value, 1)} %`,
      note: changeText(weeklyChange(body.history.fat), '%') ?? (body.fat_mass > 0 ? `${num(body.fat_mass, 1)} кг жира` : undefined),
    })
  }
  if (body.dry_lean > 0) {
    tiles.push({
      key: 'lean',
      testid: 'body-lean',
      label: 'Сухая масса',
      value: `${num(body.dry_lean, 1)} кг`,
      note:
        changeText(weeklyChange(body.history.lean), 'кг') ??
        (body.profile.extra_water ? `без ${num(body.profile.extra_water, 1)} кг воды от креатина` : undefined),
    })
  }
  if (body.resting_hr) {
    tiles.push({
      key: 'hr',
      testid: 'body-hr',
      label: 'Пульс покоя',
      value: `${num(body.resting_hr.value)} уд/мин`,
      note: `измерен ${dateOf(body.resting_hr.at)}`,
    })
  }
  const known = body.tdee > 0
  tiles.push({
    key: 'expense',
    testid: 'body-expense',
    label: 'Расход в день',
    value: known ? `${num(body.tdee)} ккал` : 'нет данных',
    note: known ? 'Что это значит' : 'Нужны вес и данные для расчётов',
    onPress: known ? onExpense : undefined,
  })
  return tiles
}

function TileBody({ tile }: { tile: Tile }) {
  return (
    <>
      <span className="block truncate text-caption text-muted">{tile.label}</span>
      <span className="mt-0.5 block break-words text-section font-semibold tabular-nums text-ink">{tile.value}</span>
      {tile.note && <span className="mt-0.5 block break-words text-caption text-muted">{tile.note}</span>}
    </>
  )
}

export function BodyTiles({ body, onExpense }: { body: BodySummary; onExpense: () => void }) {
  const tiles = tilesOf(body, onExpense)
  const lone = tiles.length % 2 === 1
  return (
    <div className="grid grid-cols-2 gap-2">
      {tiles.map((tile, i) => (
        <div
          key={tile.key}
          data-testid={tile.testid}
          className={cn('min-w-0 rounded-2xl bg-surface shadow-card md:rounded-xl md:border md:border-hairline md:shadow-none', lone && i === tiles.length - 1 && 'col-span-2')}
        >
          {tile.onPress ? (
            <button
              type="button"
              onClick={tile.onPress}
              className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-fill active:bg-tint"
            >
              <span className="min-w-0">
                <TileBody tile={tile} />
              </span>
              <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
            </button>
          ) : (
            <div className="px-3 py-2">
              <TileBody tile={tile} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
