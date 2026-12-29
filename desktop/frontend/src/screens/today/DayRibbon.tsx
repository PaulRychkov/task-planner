import { Fragment } from 'react'
import { useTopicTone } from '../../data/topicTones'
import { minutesToTime } from '../../lib/dates'
import type { ScheduleItem } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { isOpen, titleOf } from '../../lib/occurrences'
import type { Occurrence } from '../../types'
import { Section, cn } from '../../ui'

const MINUTES_IN_DAY = 24 * 60

interface DayRibbonProps {
  items: ScheduleItem[]
  now: number
  selected?: string
  onSelect: (occurrence: Occurrence) => void
}

function toneOf(item: ScheduleItem): string {
  if (!isOpen(item.occurrence) || item.moment === 'past') return 'border-hairline bg-fill text-muted'
  if (item.block && item.moment === 'now') return 'border-accent bg-accent text-white'
  return 'border-light bg-tint text-ink'
}

function NowLine({ now }: { now: number }) {
  return (
    <li aria-hidden data-testid="ribbon-now" className="flex items-center gap-3 py-0.5">
      <span className="w-12 text-right text-secondary font-semibold tabular-nums text-accent">{minutesToTime(now)}</span>
      <span className="h-0.5 flex-1 rounded-full bg-accent" />
    </li>
  )
}

export function DayRibbon({ items, now, selected, onSelect }: DayRibbonProps) {
  const toneOfTopic = useTopicTone()
  if (items.length === 0) return null
  const sorted = [...items].sort((a, b) => a.start - b.start)
  const marker = sorted.findIndex((item) => item.start > now)
  return (
    <Section compact title="Лента дня" testid="day-ribbon">
      <ol className="space-y-1.5 rounded-xl border border-hairline bg-surface p-3">
        {sorted.map((item, index) => (
          <Fragment key={item.occurrence.id}>
            {index === marker && <NowLine now={now} />}
            <li className="flex items-start gap-3">
              <span className="w-12 shrink-0 pt-2 text-right text-secondary tabular-nums text-muted">{minutesToTime(item.start)}</span>
              <button
                type="button"
                data-testid="ribbon-item"
                aria-pressed={selected === item.occurrence.id}
                onClick={() => onSelect(item.occurrence)}
                className={cn('min-w-0 flex-1 rounded-lg border-l-4 px-3 py-2 text-left', toneOf(item), selected === item.occurrence.id && 'ring-2 ring-accent ring-offset-1')}
                style={item.occurrence.task?.topic_id ? { borderLeftColor: toneOfTopic(item.occurrence.task.topic_id).solid } : undefined}
              >
                <span className="block break-words text-body">{titleOf(item.occurrence)}</span>
                {item.block && (
                  <span className="block text-secondary tabular-nums">
                    до {minutesToTime(item.end % MINUTES_IN_DAY)} · {duration(item.end - item.start)}
                  </span>
                )}
              </button>
            </li>
          </Fragment>
        ))}
        {marker === -1 && <NowLine now={now} />}
      </ol>
    </Section>
  )
}
