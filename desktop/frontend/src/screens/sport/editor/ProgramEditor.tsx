import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAction } from '../../../data/actions'
import { useExerciseGroups, useLoadTypes } from '../../../data/queries'
import { WEEKDAYS_SHORT } from '../../../lib/dates'
import { useDirtyGuard } from '../../../nav/dirtyGuard'
import { wellness } from '../../../wellness'
import type { Program, RecordRow } from '../../../wellness'
import { Button, Chip, Dialog, Disclosure, Field, List, Notice, Page, Segmented, Select, SwitchRow, TextInput, toast } from '../../../ui'
import { AddGroupSheet } from './AddGroupSheet'
import { ProgramDayBlock } from './ProgramDayBlock'
import { ProgramGroupSheet } from './ProgramGroupSheet'
import { EMPTY_PROGRAM, dayDraft, duplicateDay, groupDraft, programDraftOf, toProgram, type ProgramDayDraft, type ProgramDraft } from './programDraft'
import { moved } from './workoutDraft'

interface ProgramEditorProps {
  record?: RecordRow<Program>
  onClose: () => void
  onSaved: () => void
}

const SCHEDULE = [
  { value: 'cycle', label: 'По кругу', testid: 'schedule-cycle' },
  { value: 'weekdays', label: 'По дням недели', testid: 'schedule-weekdays' },
] as const

const DEFAULT_GROUP_SETS = 3

export default function ProgramEditor({ record, onClose, onSaved }: ProgramEditorProps) {
  const [initial] = useState(() => programDraftOf(record?.data ?? EMPTY_PROGRAM))
  const [draft, setDraft] = useState<ProgramDraft>(initial)
  const [groupOf, setGroupOf] = useState<{ day: number; group: number } | null>(null)
  const [pickingFor, setPickingFor] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const types = useLoadTypes()
  const known = useExerciseGroups()
  const { run, busy } = useAction()
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)
  const guard = useDirtyGuard(dirty, onClose)

  const change = (patch: Partial<ProgramDraft>) => setDraft((now) => ({ ...now, ...patch }))
  const updateDays = (update: (days: ProgramDayDraft[]) => ProgramDayDraft[]) => setDraft((now) => ({ ...now, days: update(now.days) }))
  const patchDay = (uid: number, next: ProgramDayDraft) => updateDays((days) => days.map((d) => (d.uid === uid ? next : d)))

  const byWeekday = draft.schedule.mode === 'weekdays'
  const weekdays = draft.schedule.weekdays ?? []
  const typeList = types.data ?? []
  const subtypes = typeList.find((t) => t.key === draft.type)?.subtypes ?? []
  const typeTitle = typeList.find((t) => t.key === draft.type)?.title
  const paramsTitle = `Тип нагрузки${typeTitle ? `: ${[typeTitle, draft.subtype].filter(Boolean).join(', ')}` : ''}`
  const knownGroups = known.data ?? []
  const openDay = draft.days.find((d) => d.uid === groupOf?.day)
  const openGroup = openDay?.groups.find((g) => g.uid === groupOf?.group)
  const pickingDay = draft.days.find((d) => d.uid === pickingFor)
  const unusedGroups = pickingDay
    ? knownGroups.filter((g) => !pickingDay.groups.some((x) => x.name.toLowerCase() === g.group.toLowerCase())).map((g) => g.group)
    : []

  const toggleWeekday = (weekday: number) =>
    change({
      schedule: {
        ...draft.schedule,
        weekdays: weekdays.includes(weekday) ? weekdays.filter((d) => d !== weekday) : [...weekdays, weekday],
      },
    })

  const save = async () => {
    const data = toProgram(draft)
    const saved = await run(() => (record ? wellness.update('program', record.id, { data }) : wellness.create('program', { data })), {
      fail: 'Не удалось сохранить',
    })
    if (!saved) return
    toast.show('Программа сохранена')
    onSaved()
    onClose()
  }

  const remove = async () => {
    setDeleting(false)
    if (!record) return
    const removed = await run(() => wellness.remove('program', record.id).then(() => true), { fail: 'Не удалось удалить' })
    if (!removed) return
    toast.show('Программа удалена')
    onSaved()
    onClose()
  }

  return (
    <Page
      title="Программа тренировок"
      onClose={guard.requestClose}
      testid="program-editor"
      footer={
        <>
          <Button variant="primary" className="flex-1 md:flex-none" disabled={busy} onClick={() => void save()} data-testid="program-save">
            Сохранить
          </Button>
          {record && (
            <Button variant="danger" icon={Trash2} disabled={busy} onClick={() => setDeleting(true)} data-testid="program-delete">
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
        <Field label="Название">
          {(id) => <TextInput id={id} value={draft.title} data-testid="program-title" onChange={(event) => change({ title: event.target.value })} />}
        </Field>
        {typeList.length > 0 && (
          <Disclosure title={paramsTitle} testid="program-params">
            <Field label="Тип нагрузки">
              {(id) => (
                <Select id={id} value={draft.type} onChange={(event) => change({ type: event.target.value, subtype: '' })}>
                  {typeList.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {subtypes.length > 0 && (
              <Field label="Подтип">
                {(id) => (
                  <Select id={id} value={draft.subtype} onChange={(event) => change({ subtype: event.target.value })}>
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
          </Disclosure>
        )}
        <div>
          <p className="mb-1 text-secondary font-medium text-ink">Как идут дни</p>
          <Segmented
            value={draft.schedule.mode}
            options={[...SCHEDULE]}
            label="Как идут дни"
            onChange={(mode) => change({ schedule: { ...draft.schedule, mode } })}
          />
          {!byWeekday && (
            <div className="mt-2">
              <p className="text-secondary text-muted">{weekdays.length === 0 ? 'Тренировки в любой день недели. Выберите дни, чтобы ограничить.' : 'Тренировки только в выбранные дни'}</p>
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS_SHORT.map((w, i) => (
                  <Chip key={w} on={weekdays.includes(i + 1)} onClick={() => toggleWeekday(i + 1)}>
                    {w}
                  </Chip>
                ))}
              </div>
            </div>
          )}
        </div>
        {draft.days.map((day, index) => (
          <ProgramDayBlock
            key={day.uid}
            day={day}
            index={index}
            count={draft.days.length}
            byWeekday={byWeekday}
            onChange={(next) => patchDay(day.uid, next)}
            onMove={(direction) => updateDays((days) => moved(days, index, direction))}
            onDuplicate={() => updateDays((days) => [...days.slice(0, index + 1), duplicateDay(day), ...days.slice(index + 1)])}
            onRemove={() => updateDays((days) => days.filter((d) => d.uid !== day.uid))}
            onOpenGroup={(uid) => setGroupOf({ day: day.uid, group: uid })}
            onAddGroup={() => setPickingFor(day.uid)}
          />
        ))}
        <Button variant="tonal" icon={Plus} onClick={() => updateDays((days) => [...days, dayDraft({ title: `День ${days.length + 1}`, groups: [] })])} data-testid="program-day-add">
          День
        </Button>
        <List>
          <SwitchRow title="Занимаюсь по ней сейчас" checked={draft.active} onChange={(active) => change({ active })} testid="program-active" />
        </List>
      </div>
      {guard.dialog}
      {pickingDay && (
        <AddGroupSheet
          groups={unusedGroups}
          onPick={(name) =>
            patchDay(pickingDay.uid, { ...pickingDay, groups: [...pickingDay.groups, groupDraft({ name, sets: DEFAULT_GROUP_SETS, exercises: [] })] })
          }
          onClose={() => setPickingFor(null)}
        />
      )}
      {openDay && openGroup && (
        <ProgramGroupSheet
          group={openGroup}
          known={knownGroups.find((k) => k.group.toLowerCase() === openGroup.name.toLowerCase())}
          first={openDay.groups[0]?.uid === openGroup.uid}
          last={openDay.groups[openDay.groups.length - 1]?.uid === openGroup.uid}
          onChange={(next) => patchDay(openDay.uid, { ...openDay, groups: openDay.groups.map((g) => (g.uid === next.uid ? next : g)) })}
          onMove={(direction) =>
            patchDay(openDay.uid, { ...openDay, groups: moved(openDay.groups, openDay.groups.findIndex((g) => g.uid === openGroup.uid), direction) })
          }
          onRemove={() => patchDay(openDay.uid, { ...openDay, groups: openDay.groups.filter((g) => g.uid !== openGroup.uid) })}
          onClose={() => setGroupOf(null)}
        />
      )}
      {deleting && (
        <Dialog
          title="Удалить программу?"
          testid="delete-dialog"
          onDismiss={() => setDeleting(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setDeleting(false), testid: 'delete-cancel' },
          ]}
        >
          Записанные тренировки останутся в истории.
        </Dialog>
      )}
    </Page>
  )
}
