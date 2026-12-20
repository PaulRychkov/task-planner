import { num } from '../../wellness'
import type { BodySummary } from '../../wellness'
import { Row } from '../../ui'
import { dateOf } from './BodyChart'
import { changeText, weeklyChange } from './bodyData'

interface MeasureRowSetProps {
  body: BodySummary
  onExpense: () => void
}

export function MeasureRowSet({ body, onExpense }: MeasureRowSetProps) {
  const weekly = body.weekly_trend ?? weeklyChange(body.history.weight)
  const fatWeekly = weeklyChange(body.history.fat)
  const leanWeekly = weeklyChange(body.history.lean)
  return (
    <>
      <Row
        testid="body-weight"
        title="Вес"
        value={body.weight ? `${num(body.weight.value, 1)} кг` : 'нет данных'}
        secondary={changeText(weekly, 'кг') ?? (body.weight ? `измерен ${dateOf(body.weight.at)}` : undefined)}
      />
      <Row
        testid="body-fat"
        title="Жир"
        value={body.fat ? `${num(body.fat.value, 1)} %` : 'нет данных'}
        secondary={changeText(fatWeekly, '%') ?? (body.fat_mass > 0 ? `${num(body.fat_mass, 1)} кг жира` : undefined)}
      />
      <Row
        testid="body-lean"
        title="Сухая масса"
        value={body.dry_lean > 0 ? `${num(body.dry_lean, 1)} кг` : 'нет данных'}
        secondary={
          changeText(leanWeekly, 'кг') ?? (body.profile.extra_water ? `без ${num(body.profile.extra_water, 1)} кг воды от креатина` : undefined)
        }
      />
      {body.resting_hr && <Row testid="body-hr" title="Пульс покоя" value={`${num(body.resting_hr.value)} уд/мин`} secondary={`измерен ${dateOf(body.resting_hr.at)}`} />}
      <Row
        testid="body-expense"
        title="Расход в день"
        value={body.tdee > 0 ? `${num(body.tdee)} ккал` : 'нет данных'}
        secondary={body.tdee > 0 ? 'Что это значит' : 'Нужны вес и данные для расчётов'}
        onPress={body.tdee > 0 ? onExpense : undefined}
        chevron={body.tdee > 0}
      />
    </>
  )
}
