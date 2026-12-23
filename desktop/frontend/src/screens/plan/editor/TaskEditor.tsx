import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '../../../api'
import { useAction } from '../../../data/actions'
import { useDirtyGuard } from '../../../nav/dirtyGuard'
import { topicOptions } from '../../../lib/tree'
import type { Task, Topic } from '../../../types'
import { Button, Dialog, Field, Notice, Page, Select, TextInput, toast } from '../../../ui'
import { DateField } from './DateField'
import { MoreFields } from './MoreFields'
import { RecurrenceFields } from './RecurrenceFields'
import { TypeFields } from './TypeFields'
import { draftToInput, validateDraft, type DraftErrors } from './taskDraft'
import { useTaskDraft } from './useTaskDraft'

interface TaskEditorProps {
  task: Task | null
  date: string
  start?: number
  topics: Topic[]
  onClose: () => void
}

export function TaskEditor({ task, date, start, topics, onClose }: TaskEditorProps) {
  const { draft, change, dirty, restored, reset, forget } = useTaskDraft(task, date, start)
  const { run, busy } = useAction()
  const [errors, setErrors] = useState<DraftErrors>({})
  const [deleting, setDeleting] = useState(false)
  const guard = useDirtyGuard(dirty, onClose, forget)
  const options = topicOptions(topics.filter((topic) => !topic.is_archived || topic.id === draft.topicId))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateDraft(draft)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    const input = draftToInput(draft, task)
    const saved = await run(() => (task ? api.updateTask(task.id, input) : api.createTask(input)), { fail: 'Не удалось сохранить' })
    if (!saved) return
    forget()
    toast.show(task ? 'Задача сохранена' : 'Задача добавлена')
    onClose()
  }

  const remove = async () => {
    if (!task) return
    setDeleting(false)
    const removed = await run(() => api.deleteTask(task.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    forget()
    toast.show('Задача удалена')
    onClose()
  }

  return (
    <Page
      title={task ? 'Задача' : 'Новая задача'}
      onClose={guard.requestClose}
      testid="task-editor"
      footer={
        <div className="flex w-full items-center gap-2">
          {task && (
            <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)} data-testid="task-delete">
              Удалить
            </Button>
          )}
          <Button type="submit" form="task-form" variant="primary" className="ml-auto flex-1 md:flex-none" disabled={busy} data-testid="task-save">
            {task ? 'Сохранить' : 'Добавить'}
          </Button>
        </div>
      }
    >
      <form id="task-form" noValidate onSubmit={(event) => void submit(event)} className="space-y-5">
        {restored && (
          <Notice tone="info" inline actionLabel="Сбросить" onAction={reset} testid="draft-restored">
            Черновик восстановлен
          </Notice>
        )}
        <Field label="Название" error={errors.title}>
          {(id) => (
            <TextInput
              id={id}
              value={draft.title}
              invalid={!!errors.title}
              autoFocus={!task}
              placeholder="Что нужно сделать"
              data-testid="task-title"
              onChange={(event) => change({ title: event.target.value })}
            />
          )}
        </Field>
        <TypeFields draft={draft} errors={errors} change={change} />
        <DateField draft={draft} errors={errors} change={change} />
        <RecurrenceFields draft={draft} errors={errors} change={change} />
        <Field label="Тема">
          {(id) => (
            <Select id={id} value={draft.topicId} onChange={(event) => change({ topicId: event.target.value })} data-testid="task-topic">
              <option value="">Без темы</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <MoreFields draft={draft} change={change} />
      </form>
      {guard.dialog}
      {deleting && task && (
        <Dialog
          title={`Удалить «${task.title}»?`}
          testid="delete-dialog"
          onDismiss={() => setDeleting(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setDeleting(false), testid: 'delete-cancel' },
          ]}
        >
          Задача и вся её история будут удалены насовсем.
        </Dialog>
      )}
    </Page>
  )
}
