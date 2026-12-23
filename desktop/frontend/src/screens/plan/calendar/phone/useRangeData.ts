import { useMemo } from 'react'
import { useDays, useOccurrences } from '../../../../data/queries'
import type { Resource } from '../../../../data/resource'
import type { FeatureSwitches } from '../../../../features'
import { addMonths, monthGrid, startOfMonth } from '../../../../lib/dates'
import { groupByDate } from '../../../../lib/occurrences'
import type { Occurrence } from '../../../../types'
import type { DaySummary } from '../../../../wellness'

function useMonthChunk(month: string, marks: boolean) {
  const grid = monthGrid(month)
  const from = grid[0]
  const to = grid[grid.length - 1]
  const occurrences = useOccurrences(from, to)
  const days = useDays(from, to, marks)
  return { from, to, occurrences, days }
}

export interface RangeData {
  byDate: Map<string, Occurrence[]>
  summaries: Map<string, DaySummary>
  loaded: (date: string) => boolean
  summarised: (date: string) => boolean
  resource: Resource<Occurrence[]>
}

export function useRangeData(anchor: string, features: FeatureSwitches): RangeData {
  const month = startOfMonth(anchor)
  const marks = features.on('sport.calendar') || features.on('nutrition.calendar') || features.on('body.calendar')
  const previous = useMonthChunk(addMonths(month, -1), marks)
  const current = useMonthChunk(month, marks)
  const next = useMonthChunk(addMonths(month, 1), marks)

  const lists = [previous.occurrences.data, next.occurrences.data, current.occurrences.data]
  const byDate = useMemo(() => {
    const unique = new Map<string, Occurrence>()
    for (const list of lists) for (const o of list ?? []) if (o.status !== 'rescheduled') unique.set(o.id, o)
    return groupByDate([...unique.values()])
  }, lists)

  const reports = [previous.days.data, next.days.data, current.days.data]
  const summaries = useMemo(() => {
    const map = new Map<string, DaySummary>()
    for (const report of reports) for (const day of report ?? []) map.set(day.date, day)
    return map
  }, reports)

  const chunks = [previous, current, next]
  const loaded = (date: string) => chunks.some((c) => c.occurrences.data !== undefined && date >= c.from && date <= c.to)
  const summarised = (date: string) => chunks.some((c) => c.days.data !== undefined && date >= c.from && date <= c.to)

  return { byDate, summaries, loaded, summarised, resource: current.occurrences }
}
