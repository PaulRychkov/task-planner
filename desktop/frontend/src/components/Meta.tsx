import { Fragment, type ReactNode } from 'react'
import { useTopicTone } from '../data/topicTones'
import { topicLabel } from '../lib/occurrences'
import type { Occurrence, Task } from '../types'
import { cn } from '../ui/cn'

export function TopicDot({ topicId, inverted, className }: { topicId: string | null | undefined; inverted?: boolean; className?: string }) {
  const toneOf = useTopicTone()
  if (!topicId) return null
  return (
    <span
      aria-hidden
      data-testid="topic-dot"
      className={cn('inline-block h-2.5 w-2.5 shrink-0 rounded-full', inverted && 'ring-2 ring-white', className)}
      style={{ backgroundColor: toneOf(topicId).solid }}
    />
  )
}

export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('flex min-w-0 flex-wrap items-center gap-x-3', className)}>{children}</span>
}

export function MetaPart({ children }: { children: string }) {
  return (
    <span className="min-w-0 whitespace-normal">
      {children.split(/(?<=,) /).map((piece, index) => (
        <Fragment key={index}>
          {index > 0 && ' '}
          <span className="inline-block max-w-full">{piece}</span>
        </Fragment>
      ))}
    </span>
  )
}

export function TopicName({ task, inverted }: { task: Task | null | undefined; inverted?: boolean }) {
  const name = topicLabel(task)
  if (!name) return null
  return (
    <span className="flex min-w-0 max-w-full items-center gap-1.5">
      <TopicDot topicId={task?.topic_id} inverted={inverted} />
      <span className="truncate">{name}</span>
    </span>
  )
}

export function aboutNode(occurrence: Occurrence, extra?: string): ReactNode {
  const note = occurrence.day_change?.note
  const named = !!topicLabel(occurrence.task)
  if (!note && !named && !extra) return undefined
  return (
    <Meta>
      {named && <TopicName task={occurrence.task} />}
      {note && <MetaPart>{note}</MetaPart>}
      {extra && <MetaPart>{extra}</MetaPart>}
    </Meta>
  )
}
