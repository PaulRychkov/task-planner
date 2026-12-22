import { useMemo, useState } from 'react'
import { Archive, ChevronRight, Plus } from 'lucide-react'
import { useTasks, useTopics } from '../../data/queries'
import { buildTopicTree, flattenTopicTree } from '../../lib/tree'
import { count } from '../../lib/format'
import type { Topic } from '../../types'
import { Screen } from '../../shell/Screen'
import { Await, Button, Empty, IconButton, List, cn } from '../../ui'
import { TopicEditor } from './TopicEditor'

const LEVEL_PX = 24

function TopicLine({ topic, depth, tasksCount, onOpen }: { topic: Topic; depth: number; tasksCount: number; onOpen: () => void }) {
  return (
    <li
      data-testid="topic-row"
      className="relative flex items-center after:absolute after:bottom-0 after:left-4 after:right-0 after:h-px after:bg-hairline last:after:hidden"
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-[inherit] py-3 pl-4 pr-3 text-left transition-colors hover:bg-fill active:bg-tint"
      >
        {Array.from({ length: depth }, (_, level) => (
          <span key={level} aria-hidden className="-my-3 -mr-3 self-stretch border-l border-hairline" style={{ width: LEVEL_PX }} />
        ))}
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words text-body', topic.is_archived ? 'text-muted' : depth === 0 ? 'font-medium text-ink' : 'text-ink')}>{topic.name}</span>
          {topic.is_archived && (
            <span className="mt-0.5 flex items-center gap-1 text-secondary text-muted">
              <Archive size={14} className="shrink-0" aria-hidden />В архиве
            </span>
          )}
          {topic.description && <span className="mt-0.5 line-clamp-2 break-words text-secondary text-muted">{topic.description}</span>}
        </span>
        {tasksCount > 0 && <span className="shrink-0 text-secondary tabular-nums text-ink2">{count(tasksCount, 'задача', 'задачи', 'задач')}</span>}
        <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
      </button>
    </li>
  )
}

export default function TopicsScreen({ onBack }: { onBack?: () => void }) {
  const topics = useTopics()
  const tasks = useTasks()
  const [editing, setEditing] = useState<{ topic: Topic | null } | null>(null)
  const rows = useMemo(() => flattenTopicTree(buildTopicTree(topics.data ?? [])), [topics.data])
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const task of tasks.data ?? []) if (task.topic_id) map.set(task.topic_id, (map.get(task.topic_id) ?? 0) + 1)
    return map
  }, [tasks.data])
  const add = () => setEditing({ topic: null })

  return (
    <Screen
      testid="topics-screen"
      title="Темы"
      onBack={onBack}
      actions={
        <>
          <IconButton icon={Plus} label="Добавить тему" tone="tonal" className="md:hidden" onClick={add} data-testid="topic-add-fab" />
          <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={add} data-testid="topic-add">
            Добавить тему
          </Button>
        </>
      }
    >
      <Await resource={topics}>
        {(all) =>
          all.length === 0 ? (
            <div className="rounded-2xl border border-hairline bg-surface md:rounded-xl">
              <Empty
                testid="topics-empty"
                title="Тем пока нет"
                action={
                  <Button variant="primary" icon={Plus} onClick={add}>
                    Добавить тему
                  </Button>
                }
              >
                Темы группируют задачи: например, «Работа» и «Учёба».
              </Empty>
            </div>
          ) : (
            <List testid="topic-list">
              {rows.map(({ topic, depth }) => (
                <TopicLine key={topic.id} topic={topic} depth={depth} tasksCount={counts.get(topic.id) ?? 0} onOpen={() => setEditing({ topic })} />
              ))}
            </List>
          )
        }
      </Await>
      {editing && <TopicEditor topic={editing.topic} topics={topics.data ?? []} onClose={() => setEditing(null)} />}
    </Screen>
  )
}
