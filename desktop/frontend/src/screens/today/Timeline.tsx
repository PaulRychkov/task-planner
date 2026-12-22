import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { ScheduleItem } from '../../lib/dayPlan'
import { count } from '../../lib/format'
import { titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { List, Row, cn } from '../../ui'
import { ScheduleRow } from './DayRows'
import type { OccurrenceActions } from './occurrenceActions'

interface TimelineProps {
  items: ScheduleItem[]
  foldPast: boolean
  actions: OccurrenceActions
  onOpen: (occurrence: Occurrence) => void
}

const FOLD_FROM = 2

export function Timeline({ items, foldPast, actions, onOpen }: TimelineProps) {
  const [expanded, setExpanded] = useState(false)
  const passed = foldPast ? items.filter((item) => item.block && item.moment === 'past') : []
  const foldable = passed.length >= FOLD_FROM
  const shown = foldable && !expanded ? items.filter((item) => !passed.includes(item)) : items
  return (
    <List>
      {foldable && (
        <Row
          testid="schedule-past"
          title={`Уже прошло: ${count(passed.length, 'блок', 'блока', 'блоков')}`}
          secondary={expanded ? undefined : passed.map((item) => titleOf(item.occurrence)).join(', ')}
          muted
          onPress={() => setExpanded(!expanded)}
          value={<ChevronDown size={20} aria-hidden className={cn('transition-transform', expanded && 'rotate-180')} />}
        />
      )}
      {shown.map((item) => (
        <ScheduleRow
          key={item.occurrence.id}
          item={item}
          onOpen={() => onOpen(item.occurrence)}
          onComplete={() => actions.complete(item.occurrence)}
          busy={actions.busy}
        />
      ))}
    </List>
  )
}
