import { useState } from 'react'
import type { FeatureSwitches } from '../../../features'
import { addDays, addMonths, dayMonth, monthTitle, weekRange, weekdayFull } from '../../../lib/dates'
import { useToday } from '../../../lib/useToday'
import type { Occurrence, Task } from '../../../types'
import { Await, useDesktop } from '../../../ui'
import { OccurrenceSheet } from '../../today/OccurrenceSheet'
import { useOccurrenceActions } from '../../today/occurrenceActions'
import { Agenda } from './Agenda'
import { CalendarHeader, type CalendarView } from './CalendarHeader'
import { DayPanel } from './DayPanel'
import { MonthGrid } from './MonthGrid'
import { TimeGrid } from './TimeGrid'
import { useCalendarData } from './useCalendarData'

interface CalendarPaneProps {
  features: FeatureSwitches
  onAdd: (date: string) => void
  onEdit: (task: Task) => void
}

function titleFor(view: CalendarView, selected: string): string {
  if (view === 'month') return monthTitle(selected)
  if (view === 'day') return `${weekdayFull(selected)}, ${dayMonth(selected)}`
  const week = weekRange(selected)
  return `${dayMonth(week[0])} – ${dayMonth(week[6])}`
}

function shifted(view: CalendarView, selected: string, direction: -1 | 1): string {
  if (view === 'month') return addMonths(selected, direction)
  return addDays(selected, direction * (view === 'week' ? 7 : 1))
}

export function CalendarPane({ features, onAdd, onEdit }: CalendarPaneProps) {
  const desktop = useDesktop()
  const today = useToday()
  const [selected, setSelected] = useState(today)
  const [chosenView, setView] = useState<CalendarView>('month')
  const [openId, setOpenId] = useState<string | null>(null)
  const actions = useOccurrenceActions()
  const data = useCalendarData(selected, features)
  const view: CalendarView = !desktop && chosenView === 'day' ? 'week' : chosenView
  const opened = data.find(openId)
  const open = (occurrence: Occurrence) => setOpenId(occurrence.id)
  const atToday = view === 'week' ? weekRange(selected).includes(today) : selected === today

  const month = (
    <MonthGrid
      grid={data.grid}
      anchor={selected}
      selected={selected}
      today={today}
      byDate={data.byDate}
      daySummaries={data.daySummaries}
      desktop={desktop}
      onSelect={setSelected}
    />
  )
  const panel = (
    <DayPanel
      date={selected}
      today={today}
      items={data.byDate.get(selected) ?? []}
      summary={data.daySummaries.get(selected)}
      features={features}
      actions={actions}
      onOpen={open}
      onAdd={onAdd}
    />
  )

  return (
    <div data-testid="calendar-pane">
      <CalendarHeader
        title={titleFor(view, selected)}
        view={view}
        desktop={desktop}
        atToday={atToday}
        onShift={(direction) => setSelected(shifted(view, selected, direction))}
        onToday={() => setSelected(today)}
        onView={setView}
      />
      <Await resource={data.occurrences} rows={6}>
        {() => (
          <>
            {view === 'month' && desktop && (
              <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
                <div className="overflow-hidden rounded-xl border-l border-t border-hairline bg-surface">{month}</div>
                {panel}
              </div>
            )}
            {view === 'month' && !desktop && (
              <>
                {month}
                <div className="mt-4">{panel}</div>
              </>
            )}
            {view === 'week' && desktop && <TimeGrid dates={weekRange(selected)} today={today} byDate={data.byDate} onOpen={open} />}
            {view === 'week' && !desktop && <Agenda dates={weekRange(selected)} today={today} byDate={data.byDate} actions={actions} onOpen={open} />}
            {view === 'day' && <TimeGrid dates={[selected]} today={today} byDate={data.byDate} onOpen={open} />}
          </>
        )}
      </Await>
      {opened && <OccurrenceSheet occurrence={opened} today={today} actions={actions} onClose={() => setOpenId(null)} onEdit={onEdit} />}
      {actions.dialogs}
    </div>
  )
}
