import { useState, type ReactNode } from 'react'
import { useTopics } from '../../../data/queries'
import type { Task } from '../../../types'
import { todayISO } from '../../../lib/dates'
import { useDesktop } from '../../../ui'
import { QuickAdd } from './QuickAdd'
import { TaskEditor } from './TaskEditor'
import type { TaskDraft } from './taskDraft'

interface Opened {
  task: Task | null
  date: string
  start?: number
  full: boolean
  seed?: TaskDraft
}

export interface TaskEditorControl {
  open: (task: Task | null, date?: string, start?: number) => void
  slot: { date: string; start: number } | null
  element: ReactNode
}

export function useTaskEditor(): TaskEditorControl {
  const [opened, setOpened] = useState<Opened | null>(null)
  const topics = useTopics()
  const desktop = useDesktop()
  const close = () => setOpened(null)
  const element = () => {
    if (!opened) return null
    if (!opened.full) {
      return (
        <QuickAdd date={opened.date} start={opened.start} topics={topics.data ?? []} onClose={close} onDetails={(seed) => setOpened({ ...opened, full: true, seed })} />
      )
    }
    return <TaskEditor task={opened.task} date={opened.date} start={opened.start} seed={opened.seed} topics={topics.data ?? []} onClose={close} />
  }
  return {
    open: (task, date = todayISO(), start) => setOpened({ task, date, start, full: task !== null || desktop }),
    slot: opened?.start !== undefined ? { date: opened.date, start: opened.start } : null,
    element: element(),
  }
}
