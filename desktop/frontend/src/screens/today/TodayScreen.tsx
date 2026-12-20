import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useOccurrences } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays, dayMonth, weekdayFull } from '../../lib/dates'
import { byDayOrder, isTimed, overdueOf } from '../../lib/occurrences'
import { useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { Await, Button, Empty, Fab, List, Progress, Section } from '../../ui'
import type { Occurrence } from '../../types'
import { useTaskEditor } from '../plan/editor/useTaskEditor'
import { HealthRows } from './HealthRows'
import { OccurrenceRow } from './OccurrenceRow'
import { OccurrenceSheet } from './OccurrenceSheet'
import { OverdueBlock } from './OverdueBlock'
import { useOccurrenceActions } from './occurrenceActions'

const LOOKBACK_DAYS = 60

interface DayItems {
  overdue: Occurrence[]
  timed: Occurrence[]
  untimed: Occurrence[]
  total: number
  done: number
}

function splitDay(list: Occurrence[], today: string): DayItems {
  const dayList = list.filter((o) => o.date === today && o.status !== 'rescheduled').sort(byDayOrder)
  const counted = dayList.filter((o) => o.status !== 'skipped')
  return {
    overdue: overdueOf(list, today).sort((a, b) => a.date.localeCompare(b.date) || byDayOrder(a, b)),
    timed: dayList.filter(isTimed),
    untimed: dayList.filter((o) => !isTimed(o)),
    total: counted.length,
    done: counted.filter((o) => o.status === 'completed').length,
  }
}

function DayProgress({ items }: { items: DayItems }) {
  if (items.total === 0) return <span className="block truncate">Задач на сегодня нет</span>
  const text = items.done === items.total ? `Всё выполнено: ${items.done} из ${items.total}` : `Выполнено ${items.done} из ${items.total}`
  return (
    <>
      <span className="block truncate">{text}</span>
      <span className="mt-1 block">
        <Progress value={items.done} target={items.total} label="Выполнено за день" thin />
      </span>
    </>
  )
}

export default function TodayScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const occurrences = useOccurrences(addDays(today, -LOOKBACK_DAYS), today)
  const actions = useOccurrenceActions()
  const editor = useTaskEditor()
  const [openId, setOpenId] = useState<string | null>(null)
  const items = useMemo(() => splitDay(occurrences.data ?? [], today), [occurrences.data, today])
  const opened = occurrences.data?.find((o) => o.id === openId)
  const addTask = () => editor.open(null, today)

  const row = (o: Occurrence, showTime: boolean) => (
    <OccurrenceRow key={o.id} occurrence={o} today={today} showTime={showTime} onOpen={() => setOpenId(o.id)} onComplete={() => actions.complete(o)} busy={actions.busy} />
  )

  return (
    <Screen
      testid="today-screen"
      title={`${weekdayFull(today)}, ${dayMonth(today)}`}
      subtitle={occurrences.data ? <DayProgress items={items} /> : undefined}
      width="wide"
      actions={
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={addTask} data-testid="task-add">
          Добавить задачу
        </Button>
      }
    >
      <Await resource={occurrences}>
        {() => (
          <>
            <Columns side={<HealthRows features={features} today={today} />}>
              {items.overdue.length > 0 && (
                <OverdueBlock items={items.overdue} today={today} actions={actions} onOpen={(o) => setOpenId(o.id)} />
              )}
              {items.timed.length > 0 && (
                <Section title="По времени" testid="today-timed">
                  <List>{items.timed.map((o) => row(o, true))}</List>
                </Section>
              )}
              {items.untimed.length > 0 && (
                <Section title="Без времени" testid="today-untimed">
                  <List>{items.untimed.map((o) => row(o, false))}</List>
                </Section>
              )}
              {items.timed.length + items.untimed.length === 0 && items.overdue.length === 0 && (
                <Empty
                  testid="today-empty"
                  title="На сегодня ничего нет"
                  action={
                    <Button variant="tonal" icon={Plus} onClick={addTask}>
                      Добавить задачу
                    </Button>
                  }
                >
                  Добавьте задачу или отдохните.
                </Empty>
              )}
            </Columns>
          </>
        )}
      </Await>
      <Fab icon={Plus} label="Добавить задачу" onClick={addTask} data-testid="task-add-fab" />
      {opened && (
        <OccurrenceSheet
          occurrence={opened}
          today={today}
          actions={actions}
          onClose={() => setOpenId(null)}
          onEdit={(task) => editor.open(task)}
        />
      )}
      {actions.dialogs}
      {editor.element}
    </Screen>
  )
}
