import type { FeatureSwitches } from '../../features'
import { selectPlanTab, useRoute, type PlanTab } from '../../nav/router'
import { Screen } from '../../shell/Screen'
import { AddAction, Segmented } from '../../ui'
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
      actions={<AddAction label="Добавить задачу" onClick={() => editor.open(null)} testid="task-add" />}
    >
      <div className="pb-4">
        <Segmented value={planTab} options={TABS} onChange={selectPlanTab} label="Раздел плана" />
      </div>
      {planTab === 'calendar' ? (
        <CalendarPane features={features} onAdd={(date) => editor.open(null, date)} onEdit={(task) => editor.open(task)} />
      ) : (
        <TasksPane onEdit={(task) => editor.open(task)} />
      )}
      {editor.element}
    </Screen>
  )
}
