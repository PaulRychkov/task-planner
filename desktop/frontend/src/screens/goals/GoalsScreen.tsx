import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { useGoals } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { goalsLabel } from '../../shell/navItems'
import { Screen } from '../../shell/Screen'
import { AddAction, Await, Button, useDesktop } from '../../ui'
import type { GoalView } from '../../wellness'
import BodySection from './BodySection'
import GoalEditor from './GoalEditor'
import { GoalList } from './GoalList'
import { GoalSheet } from './GoalSheet'
import MeasureSheet from './MeasureSheet'

interface GoalsScreenProps {
  features: FeatureSwitches
  onBack?: () => void
}

export default function GoalsScreen({ features, onBack }: GoalsScreenProps) {
  const desktop = useDesktop()
  const withGoals = features.on('goals')
  const withBody = features.on('body')
  const goals = useGoals(withGoals)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ view?: GoalView } | null>(null)
  const [measuring, setMeasuring] = useState(false)
  const opened = goals.data?.find((g) => g.id === openId) ?? null
  const vanished = openId !== null && goals.data !== undefined && opened === null

  useEffect(() => {
    if (vanished) setOpenId(null)
  }, [vanished])

  const addGoal = () => setEditing({})
  const goalTestid = desktop ? 'goal-add' : 'goal-add-fab'
  const add = withBody ? (
    <AddAction label="Записать замер" onClick={() => setMeasuring(true)} testid="measure-add" />
  ) : withGoals ? (
    <AddAction label="Добавить цель" onClick={addGoal} testid={goalTestid} />
  ) : undefined
  const newGoal = withBody ? (
    <Button variant="tonal" icon={Plus} onClick={addGoal} data-testid={goalTestid}>
      Новая цель
    </Button>
  ) : undefined

  const list = withGoals ? (
    <Await resource={goals} rows={4}>
      {(data) => <GoalList goals={data} action={newGoal} onOpen={(view) => setOpenId(view.id)} />}
    </Await>
  ) : null

  return (
    <Screen
      testid="goals-view"
      title={goalsLabel(features)}
      width="wide"
      onBack={onBack}
      actions={add}
    >
      {withGoals && withBody ? (
        <div className="flex flex-col gap-6 min-[1100px]:grid min-[1100px]:grid-cols-[minmax(0,1fr)_340px] min-[1100px]:items-start min-[1100px]:gap-8">
          <div className="min-w-0 max-w-[720px] min-[1100px]:order-2 min-[1100px]:max-w-none">
            <BodySection />
          </div>
          <div className="min-w-0 max-w-[720px] min-[1100px]:order-1 min-[1100px]:max-w-none">{list}</div>
        </div>
      ) : (
        <>
          {withBody && <BodySection />}
          {list}
        </>
      )}
      {opened && (
        <GoalSheet
          view={opened}
          onEdit={(view) => {
            setOpenId(null)
            setEditing({ view })
          }}
          onClose={() => setOpenId(null)}
        />
      )}
      {editing && <GoalEditor view={editing.view} onClose={() => setEditing(null)} />}
      {measuring && <MeasureSheet onClose={() => setMeasuring(false)} />}
    </Screen>
  )
}
