import { Plus } from 'lucide-react'
import type { FeatureSwitches } from '../../features'
import { selectPlanTab, useRoute, type PlanTab } from '../../nav/router'
import { Screen } from '../../shell/Screen'
import { Button, Fab, Segmented } from '../../ui'
import { CalendarPane } from './calendar/CalendarPane'
import { useTaskEditor } from './editor/useTaskEditor'
import { TasksPane } from './tasks/TasksPane'

const TABS: { value: PlanTab; label: string; testid: string }[] = [
  { value: 'calendar', label: 'Календарь', testid: 'plan-tab-calendar' },
  { value: 'tasks', label: 'Задачи', testid: 'plan-tab-tasks' },
]

export default function PlanScreen({ features }: { features: FeatureSwitches }) {
  const { planTab } = useRoute()
  const editor = useTaskEditor()
  return (
    <Screen
      testid="plan-screen"
      title="План"
      width="wide"
      actions={
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={() => editor.open(null)} data-testid="task-add">
          Добавить задачу
        </Button>
      }
    >
      <div className="px-4 pb-4 md:px-0">
        <Segmented value={planTab} options={TABS} onChange={selectPlanTab} label="Раздел плана" />
      </div>
      {planTab === 'calendar' ? (
        <CalendarPane features={features} onAdd={(date) => editor.open(null, date)} onEdit={(task) => editor.open(task)} />
      ) : (
        <TasksPane onEdit={(task) => editor.open(task)} />
      )}
      <Fab icon={Plus} label="Добавить задачу" onClick={() => editor.open(null)} data-testid="task-add-fab" />
      {editor.element}
    </Screen>
  )
}
