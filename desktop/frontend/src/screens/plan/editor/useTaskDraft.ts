import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Task } from '../../../types'
import { draftFromTask, normalizeDraft, type TaskDraft } from './taskDraft'

const KEEP_MS = 3 * 24 * 60 * 60 * 1000

interface Stored {
  at: number
  draft: Partial<TaskDraft>
}

const keyFor = (task: Task | null, date: string, start?: number) =>
  `draft:task:${task?.id ?? (start === undefined ? 'new' : `new:${date}:${start}`)}`

function readStored(key: string): Partial<TaskDraft> | null {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as Stored | null
    return stored && Date.now() - stored.at < KEEP_MS ? stored.draft : null
  } catch {
    return null
  }
}

export function useTaskDraft(task: Task | null, date: string, start?: number, seed?: TaskDraft) {
  const key = keyFor(task, date, start)
  const [initial] = useState(() => draftFromTask(task, date, start))
  const stored = useMemo(() => readStored(key), [key])
  const [draft, setDraft] = useState<TaskDraft>(() => seed ?? (stored ? normalizeDraft(stored, initial) : initial))
  const [restored, setRestored] = useState(!seed && stored !== null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  useEffect(() => {
    if (dirty) localStorage.setItem(key, JSON.stringify({ at: Date.now(), draft } satisfies Stored))
    else localStorage.removeItem(key)
  }, [key, draft, dirty])

  const change = useCallback((patch: Partial<TaskDraft>) => setDraft((now) => ({ ...now, ...patch })), [])
  const forget = useCallback(() => localStorage.removeItem(key), [key])
  const reset = useCallback(() => {
    localStorage.removeItem(key)
    setDraft(initial)
    setRestored(false)
  }, [key, initial])

  return { draft, change, dirty, restored, reset, forget }
}
