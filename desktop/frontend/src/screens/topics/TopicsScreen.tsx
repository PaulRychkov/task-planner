import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTasks, useTopics } from '../../data/queries'
import { buildTopicTree, flattenTopicTree } from '../../lib/tree'
import { count } from '../../lib/format'
import type { Topic } from '../../types'
import { Screen } from '../../shell/Screen'
import { Await, Button, Empty, Fab, List, Row } from '../../ui'
import { TopicEditor } from './TopicEditor'

const INDENT_PX = 20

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
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={add} data-testid="topic-add">
          Добавить тему
        </Button>
      }
    >
      <Await resource={topics}>
        {(all) =>
          all.length === 0 ? (
            <Empty
              testid="topics-empty"
              title="Тем пока нет"
              action={
                <Button variant="tonal" icon={Plus} onClick={add}>
                  Добавить тему
                </Button>
              }
            >
              Темы группируют задачи: например, «Работа» и «Учёба».
            </Empty>
          ) : (
            <List testid="topic-list">
              {rows.map(({ topic, depth }) => {
                const tasksCount = counts.get(topic.id) ?? 0
                return (
                  <Row
                    key={topic.id}
                    testid="topic-row"
                    leading={depth > 0 ? <span aria-hidden style={{ width: depth * INDENT_PX }} /> : undefined}
                    title={topic.name}
                    secondary={topic.is_archived ? 'В архиве' : topic.description || undefined}
                    muted={topic.is_archived}
                    value={tasksCount > 0 ? count(tasksCount, 'задача', 'задачи', 'задач') : undefined}
                    onPress={() => setEditing({ topic })}
                    chevron
                  />
                )
              })}
            </List>
          )
        }
      </Await>
      <Fab icon={Plus} label="Добавить тему" onClick={add} data-testid="topic-add-fab" />
      {editing && <TopicEditor topic={editing.topic} topics={topics.data ?? []} onClose={() => setEditing(null)} />}
    </Screen>
  )
}
