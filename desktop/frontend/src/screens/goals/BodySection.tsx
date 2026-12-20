import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useBody } from '../../data/queries'
import { Await, Button, Empty, List, Row, Section, Segmented, Sheet } from '../../ui'
import { num } from '../../wellness'
import type { BodySummary } from '../../wellness'
import { BodyChart, dateOf } from './BodyChart'
import { MeasureRowSet } from './MeasureRowSet'
import { ProfileEditor } from './ProfileEditor'
import MeasureSheet from './MeasureSheet'
import { SERIES, expenseText } from './bodyData'

type Open = 'measure' | 'profile' | 'expense' | null

function ExpenseSheet({ body, onClose }: { body: BodySummary; onClose: () => void }) {
  return (
    <Sheet title="Расход в день" onClose={onClose} testid="expense-sheet">
      <div className="space-y-3 px-4 pb-6 pt-2 text-body text-ink md:px-6">
        {expenseText(body).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </Sheet>
  )
}

function Chart({ body }: { body: BodySummary }) {
  const [series, setSeries] = useState('weight')
  const known = SERIES.filter((s) => (body.history[s.key]?.length ?? 0) > 0)
  const current = known.find((s) => s.key === series) ?? known[0]
  if (!current) return <Empty testid="body-empty">Замеры придут из Mi Fitness через телефон. Можно записать свой.</Empty>
  const points = body.history[current.key]
  return (
    <div data-testid="body-chart-block" className="px-4 pt-3 md:px-0">
      {known.length > 1 && (
        <Segmented
          label="Показатель"
          value={current.key}
          options={known.map((s) => ({ value: s.key, label: s.label, testid: `series-${s.key}` }))}
          onChange={setSeries}
          className="mb-3"
        />
      )}
      {points.length > 1 ? (
        <BodyChart key={current.key} points={points} unit={current.unit} label={current.title} />
      ) : (
        <p className="text-body text-muted">
          Один замер, {dateOf(points[0].at)}: {num(points[0].value, 1)} {current.unit}. График появится со второго.
        </p>
      )}
    </div>
  )
}

export default function BodySection() {
  const body = useBody()
  const [open, setOpen] = useState<Open>(null)
  return (
    <Section
      title="Тело"
      testid="body-section"
      action={
        <Button variant="text" icon={Plus} onClick={() => setOpen('measure')} data-testid="measure-add">
          Записать замер
        </Button>
      }
    >
      <Await resource={body} rows={4}>
        {(data) => (
          <>
            <List>
              <MeasureRowSet body={data} onExpense={() => setOpen('expense')} />
              <Row testid="open-profile" title="Данные для расчётов" secondary="Пол, рост, активность" onPress={() => setOpen('profile')} chevron />
            </List>
            <Chart body={data} />
            {open === 'profile' && <ProfileEditor profile={data.profile} onClose={() => setOpen(null)} />}
            {open === 'expense' && <ExpenseSheet body={data} onClose={() => setOpen(null)} />}
          </>
        )}
      </Await>
      {open === 'measure' && <MeasureSheet onClose={() => setOpen(null)} />}
    </Section>
  )
}
