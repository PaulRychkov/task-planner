import { useState } from 'react'
import type { FeatureSwitches } from '../../../../features'
import { addDays, addMonths, fromISO, monthTitle, sameMonth } from '../../../../lib/dates'
import { useToday } from '../../../../lib/useToday'
import { useLayer } from '../../../../nav/layers'
import { OfflineLine } from '../../../../shell/Screen'
import type { Occurrence, Task } from '../../../../types'
import { AddAction } from '../../../../ui'
import { OccurrenceSheet } from '../../../today/OccurrenceSheet'
import { useOccurrenceActions } from '../../../today/occurrenceActions'
import { DatePickerSheet } from './DatePickerSheet'
import { DaysPane, type Slot } from './DaysPane'
import { DaySheet, RecordsSheet, type RecordsPart } from './DaySheets'
import { MonthPane } from './MonthPane'
import { PhoneHeader, type PhoneView } from './PhoneHeader'
import { useMoveTime } from './useMoveTime'
import { useRangeData } from './useRangeData'

interface PhoneCalendarProps {
  features: FeatureSwitches
  onTasks: () => void
  draft: Slot | null
  onAdd: (date: string) => void
  onSlot: (date: string, start: number) => void
  onEdit: (task: Task) => void
}

type Panel = { kind: 'picker' } | { kind: 'day'; date: string } | { kind: 'records'; date: string; part: RecordsPart }

const STORE = 'calendar-view'

function remembered(): PhoneView {
  const stored = localStorage.getItem(STORE)
  return stored === '3days' || stored === 'month' ? stored : 'day'
}

function titleFor(selected: string, today: string): string {
  const title = monthTitle(selected)
  return fromISO(selected).getFullYear() === fromISO(today).getFullYear() ? title.replace(/\s\d{4}$/, '') : title
}

export function PhoneCalendar({ features, onTasks, draft, onAdd, onSlot, onEdit }: PhoneCalendarProps) {
  const today = useToday()
  const [selected, setSelected] = useState(today)
  const [chosen, setChosen] = useState<PhoneView>(remembered)
  const [drilledFrom, setDrilledFrom] = useState<string | null>(null)
  const [jump, setJump] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const actions = useOccurrenceActions()
  const data = useRangeData(selected, features)
  const moving = useMoveTime(data.byDate)
  const view: PhoneView = drilledFrom === null ? chosen : 'day'
  const opened = openId ? [...moving.byDate.values()].flat().find((o) => o.id === openId) : undefined
  const close = () => setPanel(null)
  const open = (occurrence: Occurrence) => setOpenId(occurrence.id)

  useLayer(drilledFrom !== null, () => {
    if (chosen === '3days' && drilledFrom !== null) setSelected(drilledFrom)
    setDrilledFrom(null)
  })

  const goTo = (date: string) => {
    setSelected(date)
    setJump((count) => count + 1)
  }

  const choose = (next: PhoneView) => {
    localStorage.setItem(STORE, next)
    setDrilledFrom(null)
    setChosen(next)
  }

  const drill = (date: string) => {
    setDrilledFrom(selected)
    goTo(date)
  }

  const addDate = view === 'month' && sameMonth(selected, today) ? today : selected

  return (
    <div data-testid="calendar-pane" className="flex min-h-0 grow flex-col">
      <PhoneHeader
        today={today}
        away={selected !== today}
        title={titleFor(selected, today)}
        view={view}
        onToday={() => goTo(today)}
        onPick={() => setPanel({ kind: 'picker' })}
        onView={choose}
        onTasks={onTasks}
      />
      <AddAction label="Добавить задачу" onClick={() => onAdd(addDate)} testid="task-add" />
      <OfflineLine />
      {view === 'month' ? (
        <MonthPane
          selected={selected}
          today={today}
          data={data}
          byDate={moving.byDate}
          sport={features.on('sport.calendar')}
          onShift={(direction) => setSelected((current) => addMonths(current, direction))}
          onDrill={drill}
        />
      ) : (
        <DaysPane
          span={view === 'day' ? 1 : 3}
          selected={selected}
          today={today}
          jump={jump}
          data={data}
          byDate={moving.byDate}
          features={features}
          draft={draft}
          onShift={(days) => setSelected((current) => addDays(current, days))}
          onSelect={goTo}
          onDrill={drill}
          onSlot={onSlot}
          onMove={moving.move}
          onOpen={open}
          onComplete={actions.complete}
          onRecords={(date, part) => setPanel({ kind: 'records', date, part })}
          onDay={(date) => setPanel({ kind: 'day', date })}
        />
      )}
      {panel?.kind === 'picker' && (
        <DatePickerSheet
          selected={selected}
          today={today}
          onClose={close}
          onPick={(date) => {
            close()
            if (view === 'month') drill(date)
            else goTo(date)
          }}
        />
      )}
      {panel?.kind === 'day' && (
        <DaySheet
          date={panel.date}
          today={today}
          summary={data.summaries.get(panel.date)}
          features={features}
          items={moving.byDate.get(panel.date) ?? []}
          actions={actions}
          onOpen={open}
          onClose={close}
        />
      )}
      {panel?.kind === 'records' && (
        <RecordsSheet date={panel.date} today={today} part={panel.part} summary={data.summaries.get(panel.date)} features={features} onClose={close} />
      )}
      {opened && <OccurrenceSheet occurrence={opened} today={today} actions={actions} onClose={() => setOpenId(null)} onEdit={onEdit} />}
      {moving.dialog}
      {actions.dialogs}
    </div>
  )
}
