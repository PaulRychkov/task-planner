import { useState } from 'react'
import type { FeatureSwitches } from '../../../features'
import { addDays, addMonths, dayMonth, fromISO, monthTitle, weekRange, weekSpan, weekdayFull } from '../../../lib/dates'
import { useToday } from '../../../lib/useToday'
import { isDesktop } from '../../../nav/router'
import type { Occurrence, Task } from '../../../types'
import { Await, useDesktop } from '../../../ui'
import { OccurrenceSheet } from '../../today/OccurrenceSheet'
import { useOccurrenceActions } from '../../today/occurrenceActions'
import { CalendarHeader, type CalendarView } from './CalendarHeader'
import { DayPanel } from './DayPanel'
import { MonthGrid } from './MonthGrid'
import { TimeGrid } from './TimeGrid'
import { WeekStrip } from './WeekStrip'
import { useCalendarData } from './useCalendarData'

interface CalendarPaneProps {
  features: FeatureSwitches
  onAdd: (date: string) => void
  onEdit: (task: Task) => void
}

function monthLabel(selected: string, today: string, desktop: boolean): string {
  const title = monthTitle(selected)
  const sameYear = fromISO(selected).getFullYear() === fromISO(today).getFullYear()
  return desktop || !sameYear ? title : title.replace(/\s\d{4}$/, '')
}

function titleFor(view: CalendarView, selected: string, today: string, desktop: boolean): string {
  if (view === 'month') return monthLabel(selected, today, desktop)
  if (view === 'day') return `${weekdayFull(selected)}, ${dayMonth(selected)}`
  const week = weekRange(selected)
  return weekSpan(week[0], week[6])
}

function shifted(view: CalendarView, selected: string, direction: -1 | 1): string {
  if (view === 'month') return addMonths(selected, direction)
  return addDays(selected, direction * (view === 'week' ? 7 : 1))
}

export function CalendarPane({ features, onAdd, onEdit }: CalendarPaneProps) {
  const desktop = useDesktop()
  const today = useToday()
  const [selected, setSelected] = useState(today)
  const [chosenView, setView] = useState<CalendarView>(() => (isDesktop() ? 'month' : 'week'))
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
        title={titleFor(view, selected, today, desktop)}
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
            {view === 'week' && !desktop && (
              <>
                <WeekStrip
                  dates={weekRange(selected)}
                  selected={selected}
                  today={today}
                  byDate={data.byDate}
                  daySummaries={data.daySummaries}
                  onSelect={setSelected}
                />
                <div className="mt-4">{panel}</div>
              </>
            )}
            {view === 'day' && <TimeGrid dates={[selected]} today={today} byDate={data.byDate} onOpen={open} />}
          </>
        )}
      </Await>
      {opened && <OccurrenceSheet occurrence={opened} today={today} actions={actions} onClose={() => setOpenId(null)} onEdit={onEdit} />}
      {actions.dialogs}
    </div>
  )
}
