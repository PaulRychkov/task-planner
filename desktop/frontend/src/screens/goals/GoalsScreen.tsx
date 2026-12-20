import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { useGoals } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { Columns } from '../../shell/Columns'
import { goalsLabel } from '../../shell/navItems'
import { Screen } from '../../shell/Screen'
import { Await, Button, Fab } from '../../ui'
import type { GoalView } from '../../wellness'
import BodySection from './BodySection'
import GoalEditor from './GoalEditor'
import { GoalList } from './GoalList'
import { GoalSheet } from './GoalSheet'

interface GoalsScreenProps {
  features: FeatureSwitches
  onBack?: () => void
}

export default function GoalsScreen({ features, onBack }: GoalsScreenProps) {
  const withGoals = features.on('goals')
  const withBody = features.on('body')
  const goals = useGoals(withGoals)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ view?: GoalView } | null>(null)
  const opened = goals.data?.find((g) => g.id === openId) ?? null
  const vanished = openId !== null && goals.data !== undefined && opened === null

  useEffect(() => {
    if (vanished) setOpenId(null)
  }, [vanished])

  const list = withGoals ? (
    <Await resource={goals} rows={4}>
      {(data) => <GoalList goals={data} onOpen={(view) => setOpenId(view.id)} />}
    </Await>
  ) : null

  return (
    <Screen
      testid="goals-view"
      title={goalsLabel(features)}
      width="wide"
      onBack={onBack}
      actions={
        withGoals ? (
          <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={() => setEditing({})} data-testid="goal-add">
            Новая цель
          </Button>
        ) : undefined
      }
    >
      {withGoals && withBody ? <Columns side={<BodySection />}>{list}</Columns> : list}
      {!withGoals && withBody && <BodySection />}
      {withGoals && <Fab icon={Plus} label="Новая цель" onClick={() => setEditing({})} data-testid="goal-add-fab" />}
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
    </Screen>
  )
}
