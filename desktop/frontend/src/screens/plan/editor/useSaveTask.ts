import { useState, type FormEvent } from 'react'
import { api } from '../../../api'
import { useAction } from '../../../data/actions'
import type { Task } from '../../../types'
import { toast } from '../../../ui'
import { draftToInput, validateDraft, type DraftErrors, type TaskDraft } from './taskDraft'

export function useSaveTask(task: Task | null, draft: TaskDraft, onSaved: () => void) {
  const { run, busy } = useAction()
  const [errors, setErrors] = useState<DraftErrors>({})

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const input = draftToInput(draft, task)
    const saved = await run(() => (task ? api.updateTask(task.id, input) : api.createTask(input)), { fail: 'Не удалось сохранить' })
    if (!saved) return
    toast.show(task ? 'Задача сохранена' : 'Задача добавлена')
    onSaved()
  }

  return { errors, submit, busy, run }
}
