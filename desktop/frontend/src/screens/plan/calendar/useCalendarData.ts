import { useMemo } from 'react'
import { useDays, useOccurrences } from '../../../data/queries'
import type { FeatureSwitches } from '../../../features'
import { monthGrid } from '../../../lib/dates'
import { groupByDate } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import type { DaySummary } from '../../../wellness'

export function useCalendarData(anchor: string, features: FeatureSwitches) {
  const grid = useMemo(() => monthGrid(anchor), [anchor])
  const from = grid[0]
  const to = grid[grid.length - 1]
  const occurrences = useOccurrences(from, to)
  const marks = features.on('sport.calendar') || features.on('nutrition.calendar') || features.on('body.calendar')
  const days = useDays(from, to, marks)
  const byDate = useMemo(
    () => groupByDate((occurrences.data ?? []).filter((o) => o.status !== 'rescheduled')),
    [occurrences.data],
  )
  const daySummaries = useMemo(() => new Map<string, DaySummary>((days.data ?? []).map((d) => [d.date, d])), [days.data])
  const find = (id: string | null): Occurrence | undefined => (id ? occurrences.data?.find((o) => o.id === id) : undefined)
  return { grid, occurrences, byDate, daySummaries, find }
}

export type CalendarData = ReturnType<typeof useCalendarData>
