import { useState, type ReactNode } from 'react'
import { useTopics } from '../../../data/queries'
import type { Task } from '../../../types'
import { todayISO } from '../../../lib/dates'
import { TaskEditor } from './TaskEditor'

interface Opened {
  task: Task | null
  date: string
  start?: number
}

export interface TaskEditorControl {
  open: (task: Task | null, date?: string, start?: number) => void
  slot: { date: string; start: number } | null
  element: ReactNode
}

export function useTaskEditor(): TaskEditorControl {
  const [opened, setOpened] = useState<Opened | null>(null)
  const topics = useTopics()
  return {
    open: (task, date = todayISO(), start) => setOpened({ task, date, start }),
    slot: opened?.start !== undefined ? { date: opened.date, start: opened.start } : null,
    element: opened ? (
      <TaskEditor task={opened.task} date={opened.date} start={opened.start} topics={topics.data ?? []} onClose={() => setOpened(null)} />
    ) : null,
  }
}
