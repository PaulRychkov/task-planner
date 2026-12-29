import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useOccurrences, useTasks, useTopics } from '../../../data/queries'
import { addDays } from '../../../lib/dates'
import { buildTopicTree, flattenTopicTree, topicOptions, topicWithDescendants } from '../../../lib/tree'
import { useToday } from '../../../lib/useToday'
import type { Task } from '../../../types'
import { Await, Disclosure, Empty, List, Section, Select, TextInput } from '../../../ui'
import { useOccurrenceActions } from '../../today/occurrenceActions'
import { groupTasks, type TaskGroup } from './groupTasks'
import { TaskRow } from './TaskRow'

const LOOKBACK_DAYS = 60
const LOOKAHEAD_DAYS = 30
const COLLAPSED: TaskGroup['key'][] = ['done', 'off']

interface TasksPaneProps {
  onEdit: (task: Task) => void
}

export function TasksPane({ onEdit }: TasksPaneProps) {
  const today = useToday()
  const tasks = useTasks()
  const topics = useTopics()
  const occurrences = useOccurrences(addDays(today, -LOOKBACK_DAYS), addDays(today, LOOKAHEAD_DAYS))
  const actions = useOccurrenceActions()
  const [query, setQuery] = useState('')
  const [topicId, setTopicId] = useState('')

  const topicIds = useMemo(() => {
    if (!topicId) return null
    const node = flattenTopicTree(buildTopicTree(topics.data ?? [])).find((n) => n.topic.id === topicId)
    return node ? topicWithDescendants(node) : new Set([topicId])
  }, [topicId, topics.data])

  const groups = useMemo(
    () => groupTasks(tasks.data ?? [], occurrences.data ?? [], today, { query, topicIds }),
    [tasks.data, occurrences.data, today, query, topicIds],
  )

  const list = (group: TaskGroup) => (
    <List>
      {group.items.map((item) => (
        <TaskRow
          key={item.task.id}
          item={item}
          group={group.key}
          today={today}
          onOpen={() => onEdit(item.task)}
          onComplete={() => item.occurrence && actions.complete(item.occurrence)}
          busy={actions.busy}
        />
      ))}
    </List>
  )

  return (
    <div data-testid="tasks-pane" className="md:max-w-[720px]">
      <div className="flex flex-wrap gap-2 md:flex-nowrap md:pb-2">
        <div className="relative min-w-[calc(180px*var(--fs,1))] flex-[3_1_0%]">
          <Search size={20} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <TextInput
            type="search"
            value={query}
            placeholder="Найти задачу"
            aria-label="Найти задачу"
            className="pl-10 shadow-card !border-transparent md:shadow-none md:!border-muted"
            data-testid="task-search"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="max-w-full flex-[1_0_auto] md:w-60 md:flex-none">
          <Select
            value={topicId}
            aria-label="Тема"
            className="shadow-card !border-transparent md:shadow-none md:!border-muted"
            data-testid="task-topic-filter"
            onChange={(event) => setTopicId(event.target.value)}
          >
            <option value="">Все темы</option>
            {topicOptions((topics.data ?? []).filter((t) => !t.is_archived)).map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <Await resource={tasks} rows={6}>
        {(all) => (
          <>
            {groups.map((group) =>
              COLLAPSED.includes(group.key) ? (
                <div key={group.key} className="mt-3" data-testid={`group-${group.key}`}>
                  <Disclosure title={`${group.title} · ${group.items.length}`}>{list(group)}</Disclosure>
                </div>
              ) : (
                <Section compact key={group.key} title={group.title} count={group.items.length} testid={`group-${group.key}`} className="first:mt-3">
                  {list(group)}
                </Section>
              ),
            )}
            {groups.length === 0 && (
              <Empty testid="tasks-empty" title={all.length === 0 ? 'Задач пока нет' : 'Ничего не найдено'}>
                {all.length === 0 ? 'Добавьте первую задачу кнопкой «Добавить».' : 'Измените запрос или выберите другую тему.'}
              </Empty>
            )}
          </>
        )}
      </Await>
      {actions.dialogs}
    </div>
  )
}
