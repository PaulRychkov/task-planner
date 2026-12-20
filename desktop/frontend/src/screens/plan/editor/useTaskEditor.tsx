import { useState, type ReactNode } from 'react'
import { useTopics } from '../../../data/queries'
import type { Task } from '../../../types'
import { todayISO } from '../../../lib/dates'
import { TaskEditor } from './TaskEditor'

interface Opened {
  task: Task | null
  date: string
}

export interface TaskEditorControl {
  open: (task: Task | null, date?: string) => void
  element: ReactNode
}

export function useTaskEditor(): TaskEditorControl {
  const [opened, setOpened] = useState<Opened | null>(null)
  const topics = useTopics()
  return {
    open: (task, date = todayISO()) => setOpened({ task, date }),
    element: opened ? <TaskEditor task={opened.task} date={opened.date} topics={topics.data ?? []} onClose={() => setOpened(null)} /> : null,
  }
}
