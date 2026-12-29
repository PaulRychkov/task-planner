import type { FeatureSwitches } from '../../features'
import { selectPlanTab, useRoute, type PlanTab } from '../../nav/router'
import { OfflineLine, Screen } from '../../shell/Screen'
import { AddAction, Segmented, cn, useDesktop, useShort } from '../../ui'
import { CalendarPane } from './calendar/CalendarPane'
import { PhoneCalendar } from './calendar/phone/PhoneCalendar'
import { useTaskEditor } from './editor/useTaskEditor'
import { PlanHeader, rememberMode, type PlanView } from './PlanHeader'
import { TasksPane } from './tasks/TasksPane'

const TABS: { value: PlanTab; label: string; testid: string }[] = [
  { value: 'calendar', label: 'Календарь', testid: 'plan-tab-calendar' },
  { value: 'tasks', label: 'Список', testid: 'plan-tab-tasks' },
]

export default function PlanScreen({ features }: { features: FeatureSwitches }) {
  const desktop = useDesktop()
  const short = useShort()
  const { planTab } = useRoute()
  const editor = useTaskEditor()
  const add = <AddAction label="Добавить задачу" onClick={() => editor.open(null)} testid="task-add" />
  const tasks = <TasksPane onEdit={(task) => editor.open(task)} />

  if (desktop && !short) {
    return (
      <Screen testid="plan-screen" title="План" width="wide" actions={add}>
        <div className="pb-4">
          <Segmented value={planTab} options={TABS} onChange={selectPlanTab} label="Раздел плана" />
        </div>
        {planTab === 'calendar' ? (
          <CalendarPane features={features} onAdd={(date) => editor.open(null, date)} onEdit={(task) => editor.open(task)} />
        ) : (
          tasks
        )}
        {editor.element}
      </Screen>
    )
  }

  const show = (view: PlanView) => {
    if (view === 'list') return
    rememberMode(view)
    selectPlanTab('calendar')
  }

  return (
    <div data-testid="plan-screen" className={cn(planTab === 'calendar' ? 'flex h-0 grow flex-col' : 'min-h-full')}>
      <h1 className="sr-only">План</h1>
      {planTab === 'calendar' ? (
        <PhoneCalendar
          features={features}
          onList={() => selectPlanTab('tasks')}
          draft={editor.slot}
          onAdd={(date) => editor.open(null, date)}
          onSlot={(date, start) => editor.open(null, date, start)}
          onEdit={(task) => editor.open(task)}
        />
      ) : (
        <>
          <PlanHeader title="Задачи" view="list" onView={show} action={add} />
          <OfflineLine />
          <div className={cn('px-4 pb-6', short ? 'pt-2' : 'pt-3')}>{tasks}</div>
        </>
      )}
      {editor.element}
    </div>
  )
}
