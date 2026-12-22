import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { api } from '../../api'
import { useAction } from '../../data/actions'
import { useDirtyGuard } from '../../nav/dirtyGuard'
import { buildTopicTree, flattenTopicTree, topicOptions, topicWithDescendants } from '../../lib/tree'
import type { Topic } from '../../types'
import { Button, Dialog, Field, List, Select, Sheet, SwitchRow, TextArea, TextInput, toast } from '../../ui'

interface TopicEditorProps {
  topic: Topic | null
  topics: Topic[]
  onClose: () => void
}

interface TopicDraft {
  name: string
  description: string
  parentId: string
  archived: boolean
}

const draftOf = (topic: Topic | null): TopicDraft => ({
  name: topic?.name ?? '',
  description: topic?.description ?? '',
  parentId: topic?.parent_id ?? '',
  archived: topic?.is_archived ?? false,
})

export function TopicEditor({ topic, topics, onClose }: TopicEditorProps) {
  const [initial] = useState(() => draftOf(topic))
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { run, busy } = useAction()
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const guard = useDirtyGuard(dirty, onClose)
  const change = (patch: Partial<TopicDraft>) => setDraft((now) => ({ ...now, ...patch }))

  const own = topic ? flattenTopicTree(buildTopicTree(topics)).find((n) => n.topic.id === topic.id) : undefined
  const parents = topicOptions(topics, own ? topicWithDescendants(own) : undefined)

  const save = async () => {
    if (!draft.name.trim()) {
      setError('Введите название')
      return
    }
    const input = { name: draft.name.trim(), parent_id: draft.parentId || null, description: draft.description.trim() || null }
    const saved = await run(() => (topic ? api.updateTopic(topic.id, { ...input, is_archived: draft.archived }) : api.createTopic(input)), {
      fail: 'Не удалось сохранить',
    })
    if (!saved) return
    toast.show(topic ? 'Тема сохранена' : 'Тема добавлена')
    onClose()
  }

  const remove = async () => {
    if (!topic) return
    setDeleting(false)
    const removed = await run(() => api.deleteTopic(topic.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    toast.show('Тема удалена')
    onClose()
  }

  return (
    <Sheet
      title={topic ? 'Тема' : 'Новая тема'}
      onClose={guard.requestClose}
      size="form"
      testid="topic-editor"
      footer={
        <div className="flex items-center gap-2">
          {topic && (
            <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)} data-testid="topic-delete">
              Удалить
            </Button>
          )}
          <Button type="submit" form="topic-form" variant="primary" className="ml-auto flex-1 md:flex-none" disabled={busy} data-testid="topic-save">
            {topic ? 'Сохранить' : 'Добавить'}
          </Button>
        </div>
      }
    >
      <form
        id="topic-form"
        noValidate
        className="space-y-4 px-4 pb-4 pt-2 md:px-6"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <Field label="Название" error={error}>
          {(id) => (
            <TextInput
              id={id}
              value={draft.name}
              invalid={!!error}
              autoFocus={!topic}
              placeholder="Например, Поиск работы"
              data-testid="topic-name"
              onChange={(event) => {
                setError(null)
                change({ name: event.target.value })
              }}
            />
          )}
        </Field>
        <Field label="Описание" hint="Необязательно. Видно в списке под названием.">
          {(id) => <TextArea id={id} rows={3} value={draft.description} data-testid="topic-description" onChange={(event) => change({ description: event.target.value })} />}
        </Field>
        <Field label="Входит в тему" hint="Так получается вложенность: например, «Работа» → «Отчёты».">
          {(id) => (
            <Select id={id} value={draft.parentId} data-testid="topic-parent" onChange={(event) => change({ parentId: event.target.value })}>
              <option value="">Верхний уровень</option>
              {parents.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {topic && (
          <List>
            <SwitchRow title="В архиве" secondary="Архивная тема не предлагается при создании задач" checked={draft.archived} onChange={(archived) => change({ archived })} testid="topic-archived" />
          </List>
        )}
      </form>
      {guard.dialog}
      {deleting && topic && (
        <Dialog
          title={`Удалить тему «${topic.name}»?`}
          testid="delete-dialog"
          onDismiss={() => setDeleting(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setDeleting(false), testid: 'delete-cancel' },
          ]}
        >
          Задачи и подтемы останутся, но без этой темы.
        </Dialog>
      )}
    </Sheet>
  )
}
