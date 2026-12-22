import { minutesToTime } from '../../lib/dates'
import type { DayPlan, ScheduleItem } from '../../lib/dayPlan'
import { duration } from '../../lib/format'
import { titleOf } from '../../lib/occurrences'
import { Progress } from '../../ui'

interface NowCardProps {
  plan: DayPlan
  now: number
}

function nextLine(next: ScheduleItem, now: number): string {
  return `Дальше: ${titleOf(next.occurrence)} в ${minutesToTime(next.start)} · через ${duration(next.start - now)}`
}

function Current({ item, next, now }: { item: ScheduleItem; next: ScheduleItem | null; now: number }) {
  return (
    <>
      <p className="text-secondary font-medium text-ink2">Сейчас</p>
      <p className="mt-0.5 break-words text-title font-semibold">{titleOf(item.occurrence)}</p>
      <p className="mt-0.5 text-secondary text-ink2">
        до {minutesToTime(item.end)} · осталось {duration(item.end - now)}
      </p>
      <div className="mt-3">
        <Progress value={now - item.start} target={item.end - item.start} label="Сколько прошло" track="surface" />
      </div>
      {next && <p className="mt-3 break-words text-secondary text-ink">{nextLine(next, now)}</p>}
    </>
  )
}

function Upcoming({ item, now }: { item: ScheduleItem; now: number }) {
  const range = item.block ? `${minutesToTime(item.start)}–${minutesToTime(item.end)}` : minutesToTime(item.start)
  return (
    <>
      <p className="text-secondary font-medium text-ink2">Дальше</p>
      <p className="mt-0.5 break-words text-title font-semibold">{titleOf(item.occurrence)}</p>
      <p className="mt-0.5 text-secondary text-ink2">
        {range} · через {duration(item.start - now)}
      </p>
    </>
  )
}

export function NowCard({ plan, now }: NowCardProps) {
  if (plan.schedule.length === 0) return null
  return (
    <section data-testid="today-now" aria-label="Сейчас" className="mb-6 rounded-2xl bg-tint px-4 py-4 md:rounded-xl">
      {plan.current ? (
        <Current item={plan.current} next={plan.next} now={now} />
      ) : plan.next ? (
        <Upcoming item={plan.next} now={now} />
      ) : (
        <>
          <p className="text-secondary font-medium text-ink2">Сейчас</p>
          <p className="mt-0.5 text-title font-semibold">Распорядок закончен</p>
        </>
      )}
    </section>
  )
}
