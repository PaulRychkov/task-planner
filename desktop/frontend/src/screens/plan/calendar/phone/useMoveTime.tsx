import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../../../../api'
import { useAction } from '../../../../data/actions'
import { minutesToTime } from '../../../../lib/dates'
import { titleOf } from '../../../../lib/occurrences'
import { taskToInput } from '../../../../lib/taskInput'
import type { Occurrence, Task } from '../../../../types'
import { Dialog, toast } from '../../../../ui'

interface Override {
  from: number
  to: number
}

interface Question {
  occurrence: Occurrence
  task: Task
  start: number
}

export interface MoveTime {
  byDate: Map<string, Occurrence[]>
  move: (occurrence: Occurrence, start: number) => void
  dialog: ReactNode
}

function shifted(occurrence: Occurrence, overrides: Map<string, Override>): Occurrence {
  const override = overrides.get(occurrence.task_id)
  if (!override || !occurrence.task || occurrence.task.start_time_minutes !== override.from) return occurrence
  return { ...occurrence, task: { ...occurrence.task, start_time_minutes: override.to } }
}

export function useMoveTime(source: Map<string, Occurrence[]>): MoveTime {
  const { run } = useAction()
  const [overrides, setOverrides] = useState<Map<string, Override>>(() => new Map())
  const [question, setQuestion] = useState<Question | null>(null)

  const override = (taskId: string, value: Override | null) =>
    setOverrides((current) => {
      const next = new Map(current)
      if (value) next.set(taskId, value)
      else next.delete(taskId)
      return next
    })

  useEffect(() => {
    const landed = [...source.values()].flat().filter((o) => overrides.get(o.task_id)?.to === o.task?.start_time_minutes)
    if (landed.length === 0) return
    setOverrides((current) => {
      const next = new Map(current)
      for (const o of landed) next.delete(o.task_id)
      return next
    })
  }, [source])

  const byDate = useMemo(() => {
    if (overrides.size === 0) return source
    return new Map([...source].map(([date, items]) => [date, items.map((o) => shifted(o, overrides))]))
  }, [source, overrides])

  const save = async (task: Task, start: number) => {
    const before = taskToInput(task)
    const from = task.start_time_minutes!
    override(task.id, { from, to: start })
    const saved = await run(() => api.updateTask(task.id, { ...before, start_time_minutes: start }), { fail: 'Не удалось перенести' })
    if (!saved) return override(task.id, null)
    toast.show(`Перенесено на ${minutesToTime(start)}`, {
      label: 'Отменить',
      onSelect: () => {
        override(task.id, { from: start, to: from })
        void run(() => api.updateTask(task.id, before), { done: `Вернул на ${minutesToTime(from)}`, fail: 'Не удалось вернуть' })
      },
    })
  }

  const move = (occurrence: Occurrence, start: number) => {
    const task = occurrence.task
    if (!task || task.start_time_minutes === null || task.start_time_minutes === start) return
    if (task.recurrence_kind === 'once') return void save(task, start)
    override(task.id, { from: task.start_time_minutes, to: start })
    setQuestion({ occurrence, task, start })
  }

  const decline = () => {
    if (question) override(question.task.id, null)
    setQuestion(null)
  }

  const accept = () => {
    if (!question) return
    setQuestion(null)
    void save(question.task, question.start)
  }

  const dialog = question ? (
    <Dialog
      title={`Перенести «${titleOf(question.occurrence)}» на ${minutesToTime(question.start)}?`}
      testid="move-dialog"
      onDismiss={decline}
      actions={[
        { label: 'Перенести во всех днях', variant: 'primary', onSelect: accept, testid: 'move-all' },
        { label: 'Не переносить', variant: 'text', onSelect: decline, testid: 'move-cancel' },
      ]}
    >
      Это повторяющееся дело, время у него общее для всех дней. Перенести только один день пока нельзя.
    </Dialog>
  ) : null

  return { byDate, move, dialog }
}
