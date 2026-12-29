import { CalendarDays } from 'lucide-react'
import type { FeatureSwitches } from '../../features'
import { selectPlanTab, useRoute, type PlanTab } from '../../nav/router'
import { OfflineLine, Screen } from '../../shell/Screen'
import { AddAction, IconButton, Segmented, useDesktop } from '../../ui'
import { CalendarPane } from './calendar/CalendarPane'
import { PhoneCalendar } from './calendar/phone/PhoneCalendar'
import { useTaskEditor } from './editor/useTaskEditor'
import { TasksPane } from './tasks/TasksPane'

const TABS: { value: PlanTab; label: string; testid: string }[] = [
  { value: 'calendar', label: 'Календарь', testid: 'plan-tab-calendar' },
  { value: 'tasks', label: 'Задачи', testid: 'plan-tab-tasks' },
]

export default function PlanScreen({ features }: { features: FeatureSwitches }) {
  const desktop = useDesktop()
  const { planTab } = useRoute()
  const editor = useTaskEditor()
  const add = <AddAction label="Добавить задачу" onClick={() => editor.open(null)} testid="task-add" />
  const tasks = <TasksPane onEdit={(task) => editor.open(task)} />

  if (desktop) {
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

  return (
    <div data-testid="plan-screen" className={planTab === 'calendar' ? 'flex h-0 grow flex-col' : 'min-h-full'}>
      <h1 className="sr-only">План</h1>
      {planTab === 'calendar' ? (
        <PhoneCalendar
          features={features}
          onTasks={() => selectPlanTab('tasks')}
          draft={editor.slot}
          onAdd={(date) => editor.open(null, date)}
          onSlot={(date, start) => editor.open(null, date, start)}
          onEdit={(task) => editor.open(task)}
        />
      ) : (
        <>
          <header className="sticky top-0 z-20 border-b border-hairline bg-surface pt-[env(safe-area-inset-top,0px)]">
            <div className="flex min-h-14 items-center gap-1 px-2">
              <h2 className="min-w-0 flex-1 truncate pl-2 text-title font-bold">Задачи</h2>
              <IconButton icon={CalendarDays} label="Календарь" onClick={() => selectPlanTab('calendar')} data-testid="plan-tab-calendar" />
              {add}
            </div>
          </header>
          <OfflineLine />
          <div className="px-4 pb-24 pt-3">{tasks}</div>
        </>
      )}
      {editor.element}
    </div>
  )
}
