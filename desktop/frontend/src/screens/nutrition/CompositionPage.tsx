import { useDayOverview } from '../../data/queries'
import { dayMonth } from '../../lib/dates'
import { Await, Page } from '../../ui'
import { NutrientGroups } from './NutrientGroups'

interface CompositionPageProps {
  date: string
  today: string
  onClose: () => void
}

export function CompositionPage({ date, today, onClose }: CompositionPageProps) {
  const overview = useDayOverview(date)
  return (
    <Page title={date === today ? 'Состав за сегодня' : `Состав за ${dayMonth(date)}`} onClose={onClose} testid="composition-page">
      <div className="-mx-4 md:mx-0">
        <Await resource={overview} rows={5}>
          {(data) => <NutrientGroups overview={data} />}
        </Await>
      </div>
    </Page>
  )
}
