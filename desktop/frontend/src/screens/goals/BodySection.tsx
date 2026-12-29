import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { Panel } from '../../components/wellness/blocks'
import { useBody } from '../../data/queries'
import { Await, Empty, List, Row, Section, Sheet } from '../../ui'
import type { BodySummary } from '../../wellness'
import { BodyTiles } from './BodyTiles'
import { ProfileEditor } from './ProfileEditor'
import { WeightCard } from './WeightCard'
import { expenseText, hasBodyData } from './bodyData'

type Open = 'profile' | 'expense' | null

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

export default function BodySection() {
  const body = useBody()
  const [open, setOpen] = useState<Open>(null)
  return (
    <Section title="Тело" testid="body-section">
      <Await resource={body} rows={4}>
        {(data) => (
          <div className="space-y-3">
            {hasBodyData(data) ? (
              <>
                <WeightCard body={data} />
                <BodyTiles body={data} onExpense={() => setOpen('expense')} />
              </>
            ) : (
              <Panel>
                <Empty testid="body-empty">Замеры придут из Mi Fitness через телефон. Можно записать свой.</Empty>
              </Panel>
            )}
            <List>
              <Row
                testid="open-profile"
                leading={<UserRound size={20} aria-hidden />}
                title="Данные для расчётов"
                secondary="Пол, рост, активность"
                onPress={() => setOpen('profile')}
                chevron
              />
            </List>
            {open === 'profile' && <ProfileEditor profile={data.profile} onClose={() => setOpen(null)} />}
            {open === 'expense' && <ExpenseSheet body={data} onClose={() => setOpen(null)} />}
          </div>
        )}
      </Await>
    </Section>
  )
}
