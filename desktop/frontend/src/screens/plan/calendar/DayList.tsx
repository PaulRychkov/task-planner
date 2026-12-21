import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { count } from '../../../lib/format'
import { isRoutine, timeLabel, titleOf } from '../../../lib/occurrences'
import type { Occurrence } from '../../../types'
import { List, Row, cn } from '../../../ui'
import { OccurrenceRow } from '../../today/OccurrenceRow'
import type { OccurrenceActions } from '../../today/occurrenceActions'

interface DayListProps {
  date: string
  today: string
  items: Occurrence[]
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

function routineLine(routines: Occurrence[], date: string, today: string): string {
  if (date <= today) {
    const counted = routines.filter((o) => o.status !== 'skipped')
    return `Выполнено ${counted.filter((o) => o.status === 'completed').length} из ${counted.length}`
  }
  return routines.map(titleOf).join(', ')
}

export function DayList({ date, today, items, actions, onOpen }: DayListProps) {
  const [expanded, setExpanded] = useState(false)
  const routines = items.filter(isRoutine)
  const single = items.filter((o) => !isRoutine(o))
  const timed = items.some((o) => timeLabel(o) !== '')
  const row = (o: Occurrence) => (
    <OccurrenceRow key={o.id} occurrence={o} today={today} showTime={timed} onOpen={() => onOpen(o)} onComplete={() => actions.complete(o)} busy={actions.busy} />
  )
  return (
    <List>
      {single.map(row)}
      {routines.length > 0 && (
        <Row
          testid="routine-group"
          title={`Повторяющиеся: ${count(routines.length, 'дело', 'дела', 'дел')}`}
          secondary={routineLine(routines, date, today)}
          onPress={() => setExpanded(!expanded)}
          value={<ChevronDown size={20} aria-hidden className={cn('text-muted transition-transform', expanded && 'rotate-180')} />}
        />
      )}
      {expanded && routines.map(row)}
    </List>
  )
}
