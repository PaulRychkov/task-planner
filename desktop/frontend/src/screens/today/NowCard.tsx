import { Meta, MetaPart, TopicName } from '../../components/Meta'
import { minutesToTime } from '../../lib/dates'
import type { ScheduleItem } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { titleOf } from '../../lib/occurrences'
import { Progress, cn, useShort } from '../../ui'
import { DoneButton } from './OccurrenceRow'
import type { Lead } from './dayGroups'

const MINUTES_IN_DAY = 24 * 60

interface NowCardProps {
  lead: Lead
  next: ScheduleItem | null
  now: number
  selected: boolean
  busy: boolean
  onOpen: () => void
  onComplete: () => void
}

export function NowCard({ lead, next, now, selected, busy, onOpen, onComplete }: NowCardProps) {
  const { item, going } = lead
  const { occurrence, start, end, block } = item
  const title = titleOf(occurrence)
  const range = block ? `${minutesToTime(start)}–${minutesToTime(end % MINUTES_IN_DAY)}` : minutesToTime(start)
  const heading = going ? `Сейчас · до ${minutesToTime(end % MINUTES_IN_DAY)}` : `Дальше · через ${duration(start - now)}`
  const soft = going ? 'text-white/90' : 'text-ink2'
  const note = occurrence.day_change?.note
  const short = useShort()
  return (
    <section
      data-testid="today-now"
      aria-label={going ? 'Сейчас' : 'Дальше'}
      aria-current={going ? 'time' : undefined}
      className={cn(
        'relative rounded-2xl shadow-card md:rounded-xl',
        short ? 'py-2' : 'py-3',
        going ? 'bg-accent text-white' : 'bg-tint text-ink',
        selected && 'ring-2 ring-accent ring-offset-2 ring-offset-canvas',
      )}
    >
      <button type="button" data-testid="now-open" aria-label={`Открыть: ${title}`} onClick={onOpen} className="absolute inset-0 rounded-[inherit]" />
      <div className="pointer-events-none relative flex items-start gap-1 pr-4">
        <span className={cn('pointer-events-auto flex', short ? 'pt-3' : 'pt-5')}>
          <DoneButton inverted={going} occurrence={occurrence} onComplete={onComplete} busy={busy} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn('text-secondary font-semibold', soft)}>{heading}</p>
          <p data-testid="now-title" className="mt-0.5 line-clamp-2 break-words text-title font-bold">
            {title}
          </p>
          <Meta className={cn('text-body', soft)}>
            <MetaPart>{going ? `осталось ${duration(end - now)}` : range}</MetaPart>
            <TopicName task={occurrence.task} inverted={going} />
          </Meta>
          {note && (
            <p data-testid="now-note" className={cn('text-secondary', soft)}>
              {note}
            </p>
          )}
        </div>
      </div>
      {going && (
        <div className={cn('pointer-events-none relative px-4', short ? 'mt-2' : 'mt-3')}>
          <Progress value={now - start} target={end - start} label="Сколько прошло" track="inverse" />
        </div>
      )}
      {next && (
        <p data-testid="now-next" className={cn('pointer-events-none relative line-clamp-2 break-words px-4 text-secondary', short ? 'mt-2' : 'mt-3', soft)}>
          Дальше: {titleOf(next.occurrence)} <span className="whitespace-nowrap">в {minutesToTime(next.start)}</span>
        </p>
      )}
    </section>
  )
}
