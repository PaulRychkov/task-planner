import { useMemo, useState } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { splitLabel } from '../../../components/wellness/blocks'
import { useAction } from '../../../data/actions'
import { useExerciseGroups, useLoadTypes } from '../../../data/queries'
import { nextUid } from '../../../lib/uid'
import { useDirtyGuard } from '../../../nav/dirtyGuard'
import { setsText, wellness } from '../../../wellness'
import type { PlannedWorkout, RecordRow, Workout } from '../../../wellness'
import { Button, Dialog, Field, Notice, Page, Select, TextArea, TextInput, cn, toast } from '../../../ui'
import { dayWithWeekday } from '../sportData'
import { AddGroupSheet } from './AddGroupSheet'
import { GroupSection } from './GroupSection'
import { countedSets, draftOf, moved, toWorkout, type EditGroup, type WorkoutDraft } from './workoutDraft'

interface WorkoutEditorProps {
  date: string
  record?: RecordRow<Workout>
  planned?: PlannedWorkout
  weights: boolean
  onClose: () => void
  onSaved: () => void
}

const DEFAULT_GROUP_SETS = 3

const totalSets = (groups: EditGroup[]): number => groups.reduce((n, g) => n + (g.skipped ? 0 : Math.max(g.sets, countedSets(g))), 0)

export default function WorkoutEditor({ date, record, planned, weights, onClose, onSaved }: WorkoutEditorProps) {
  const [initial] = useState(() => draftOf(record, planned, date))
  const [draft, setDraft] = useState<WorkoutDraft>(initial)
  const [addingGroup, setAddingGroup] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const types = useLoadTypes()
  const known = useExerciseGroups()
  const { run, busy } = useAction()
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const guard = useDirtyGuard(dirty, onClose)

  const change = (patch: Partial<WorkoutDraft>) => setDraft((now) => ({ ...now, ...patch }))
  const updateGroups = (update: (groups: EditGroup[]) => EditGroup[]) => setDraft((now) => ({ ...now, groups: update(now.groups) }))

  const shelf = useMemo(() => new Map((known.data ?? []).map((g) => [g.group.toLowerCase(), g])), [known.data])
  const used = new Set(draft.groups.map((g) => g.name.toLowerCase()))
  const available = (known.data ?? []).filter((g) => !used.has(g.group.toLowerCase())).map((g) => g.group)
  const typeList = types.data ?? []
  const subtypes = typeList.find((t) => t.key === draft.type)?.subtypes ?? []
  const planOf = (name: string) => planned?.groups.find((g) => g.name.toLowerCase() === name.toLowerCase())
  const title = draft.title.trim() || 'Тренировка'
  const shortTitle = splitLabel(title).label || title
  const sets = totalSets(draft.groups)
  const timeRange = draft.start && draft.end ? `${draft.start}–${draft.end}` : draft.start
  const meta = [dayWithWeekday(draft.day), timeRange, sets > 0 ? setsText(sets) : ''].filter(Boolean).join(' · ')
  let position = 0

  const save = async () => {
    const { day, at, data } = toWorkout(draft)
    const input = { date: day, at, data }
    const saved = await run(() => (record ? wellness.update('workout', record.id, input) : wellness.create('workout', input)), {
      fail: 'Не удалось сохранить',
    })
    if (!saved) return
    toast.show(record ? 'Тренировка сохранена' : 'Тренировка записана')
    onSaved()
    onClose()
  }

  const remove = async () => {
    setDeleting(false)
    if (!record) return
    const removed = await run(() => wellness.remove('workout', record.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    toast.show('Тренировка удалена')
    onSaved()
    onClose()
  }

  return (
    <Page
      title={`${shortTitle} · ${dayWithWeekday(draft.day)}`}
      onClose={guard.requestClose}
      testid="workout-editor"
      footer={
        <>
          <Button variant="primary" className="flex-1 md:flex-none" disabled={busy} onClick={() => void save()} data-testid="workout-save">
            Сохранить
          </Button>
          {record && (
            <Button variant="danger" icon={Trash2} disabled={busy} onClick={() => setDeleting(true)} data-testid="workout-delete">
              Удалить
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        {known.error && !known.data && (
          <Notice testid="form-error" actionLabel="Повторить" onAction={() => void known.refetch()}>
            Не удалось загрузить список упражнений: {known.error}
          </Notice>
        )}
        <section className="rounded-2xl bg-surface shadow-card md:border md:border-hairline md:shadow-none md:rounded-xl">
          <button
            type="button"
            aria-expanded={detailsOpen}
            data-testid="workout-details"
            onClick={() => setDetailsOpen(!detailsOpen)}
            className="flex min-h-14 w-full items-center gap-3 rounded-[inherit] px-4 py-3 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block break-words text-section font-semibold">{title}</span>
              <span className="block text-secondary text-muted">{meta}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-secondary font-medium text-accent">
              {detailsOpen ? 'Свернуть' : 'Изменить'}
              <ChevronDown size={20} className={cn('transition-transform', detailsOpen && 'rotate-180')} aria-hidden />
            </span>
          </button>
          {detailsOpen && (
            <div className="space-y-4 border-t border-hairline px-4 py-4">
              <Field label="Название">
                {(id) => <TextInput id={id} value={draft.title} data-testid="workout-title" onChange={(event) => change({ title: event.target.value })} />}
              </Field>
              <Field label="День">
                {(id) => (
                  <TextInput
                    id={id}
                    type="date"
                    value={draft.day}
                    data-testid="workout-day"
                    onChange={(event) => event.target.value && change({ day: event.target.value })}
                  />
                )}
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Начало">
                  {(id) => <TextInput id={id} type="time" value={draft.start} data-testid="workout-start" onChange={(event) => change({ start: event.target.value })} />}
                </Field>
                <Field label="Конец">
                  {(id) => <TextInput id={id} type="time" value={draft.end} data-testid="workout-end" onChange={(event) => change({ end: event.target.value })} />}
                </Field>
              </div>
              {typeList.length > 0 && (
                <Field label="Тип нагрузки">
                  {(id) => (
                    <Select id={id} value={draft.type} data-testid="workout-type" onChange={(event) => change({ type: event.target.value, subtype: '' })}>
                      {typeList.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.title}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              )}
              {subtypes.length > 0 && (
                <Field label="Подтип">
                  {(id) => (
                    <Select id={id} value={draft.subtype} data-testid="workout-subtype" onChange={(event) => change({ subtype: event.target.value })}>
                      <option value="">Не выбран</option>
                      {subtypes.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              )}
              <Field label="Заметка">
                {(id) => <TextArea id={id} rows={2} value={draft.note} data-testid="workout-note" onChange={(event) => change({ note: event.target.value })} />}
              </Field>
            </div>
          )}
        </section>
        {draft.groups.length === 0 ? (
          <p data-testid="groups-empty" className="py-6 text-center text-body text-muted">
            Групп пока нет. Добавьте группу мышц, которую тренировали.
          </p>
        ) : (
          <ul data-testid="group-list" className="space-y-3">
            {draft.groups.map((g, index) => (
              <GroupSection
                key={g.uid}
                group={g}
                position={g.skipped ? 0 : ++position}
                known={shelf.get(g.name.toLowerCase())}
                plan={planOf(g.name)}
                weights={weights}
                first={index === 0}
                last={index === draft.groups.length - 1}
                defaultOpen={index === 0 && !g.skipped}
                onChange={(next) => updateGroups((groups) => groups.map((x) => (x.uid === next.uid ? next : x)))}
                onMove={(direction) => updateGroups((groups) => moved(groups, index, direction))}
                onRemove={() => updateGroups((groups) => groups.filter((x) => x.uid !== g.uid))}
              />
            ))}
          </ul>
        )}
        {available.length > 0 && (
          <Button variant="tonal" icon={Plus} block className="md:w-auto" onClick={() => setAddingGroup(true)} data-testid="group-add">
            Группа мышц
          </Button>
        )}
      </div>
      {guard.dialog}
      {addingGroup && (
        <AddGroupSheet
          groups={available}
          onPick={(name) =>
            updateGroups((groups) => [...groups, { uid: nextUid(), name, order: groups.length + 1, sets: DEFAULT_GROUP_SETS, exercises: [] }])
          }
          onClose={() => setAddingGroup(false)}
        />
      )}
      {deleting && (
        <Dialog
          title="Удалить тренировку?"
          testid="delete-dialog"
          onDismiss={() => setDeleting(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setDeleting(false), testid: 'delete-cancel' },
          ]}
        >
          Запись пропадёт из истории.
        </Dialog>
      )}
    </Page>
  )
}
