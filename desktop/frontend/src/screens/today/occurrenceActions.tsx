import { useState, type ReactNode } from 'react'
import { SkipForward } from 'lucide-react'
import { api } from '../../api'
import { useAction } from '../../data/actions'
import { addDays, daysBetween, todayISO } from '../../lib/dates'
import { titleOf } from '../../lib/occurrences'
import { taskToInput } from '../../lib/taskInput'
import type { Occurrence, Task, TaskInput } from '../../types'
import { Dialog, toast } from '../../ui'

export function postponeTarget(occurrence: Occurrence): string {
  const today = todayISO()
  return addDays(occurrence.date > today ? occurrence.date : today, 1)
}

function postponedInput(task: Task, occurrence: Occurrence, target: string): TaskInput {
  const input = taskToInput(task)
  if (task.recurrence_kind === 'once') return { ...input, start_date: target, due: task.due ? target : null }
  return { ...input, start_date: addDays(task.start_date, daysBetween(occurrence.date, target)) }
}

export interface OccurrenceActions {
  busy: boolean
  complete: (occurrence: Occurrence) => void
  reopen: (occurrence: Occurrence) => void
  progress: (occurrence: Occurrence, minutes: number) => void
  skip: (occurrence: Occurrence) => void
  postpone: (occurrence: Occurrence) => void
  moveOverdue: (tasks: Task[]) => Promise<void>
  dialogs: ReactNode
}

export function useOccurrenceActions(): OccurrenceActions {
  const { run, busy } = useAction()
  const [skipping, setSkipping] = useState<Occurrence | null>(null)

  const reopen = (occurrence: Occurrence) => void run(() => api.reopenOccurrence(occurrence.id), { fail: 'Не удалось вернуть' })

  const markDone = async (occurrence: Occurrence) => {
    const marked = await run(() => api.completeOccurrence(occurrence.id).then(() => true), { fail: 'Не удалось отметить' })
    if (marked) toast.show(`Выполнено: ${titleOf(occurrence)}`, { label: 'Вернуть', onSelect: () => reopen(occurrence) })
  }

  const complete = (occurrence: Occurrence) => (occurrence.status === 'completed' ? reopen(occurrence) : void markDone(occurrence))

  const progress = (occurrence: Occurrence, minutes: number) =>
    void run(() => api.addProgress(occurrence.id, minutes), { fail: 'Не удалось записать время' })

  const postpone = (occurrence: Occurrence) => {
    const task = occurrence.task
    if (!task) return
    const target = postponeTarget(occurrence)
    void run(() => api.updateTask(task.id, postponedInput(task, occurrence, target)), {
      done: 'Отложено',
      fail: 'Не удалось отложить',
    })
  }

  const moveOverdue = async (tasks: Task[]) => {
    const moved = await run(
      async () => {
        let count = 0
        for (const task of tasks) count += (await api.rescheduleMissed(task.id)).rescheduled
        return count
      },
      { fail: 'Не удалось перенести' },
    )
    if (moved !== undefined) toast.show(`Перенесено на сегодня: ${moved}`)
  }

  const dialogs = skipping ? (
    <Dialog
      title={`Пропустить «${titleOf(skipping)}»?`}
      testid="skip-dialog"
      onDismiss={() => setSkipping(null)}
      actions={[
        {
          label: 'Пропустить',
          variant: 'danger',
          icon: SkipForward,
          testid: 'skip-confirm',
          onSelect: () => {
            const target = skipping
            setSkipping(null)
            void run(() => api.skipOccurrence(target.id), { done: 'Пропущено', fail: 'Не удалось пропустить' })
          },
        },
        { label: 'Не пропускать', variant: 'text', onSelect: () => setSkipping(null), testid: 'skip-cancel' },
      ]}
    >
      Пропущенное можно вернуть из карточки дела.
    </Dialog>
  ) : null

  return { busy, complete, reopen, progress, skip: setSkipping, postpone, moveOverdue, dialogs }
}
