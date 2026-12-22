import { PRIORITY_LEVELS, priorityWeightPercent } from '../../../lib/priority'
import type { ActivityKind } from '../../../types'
import { Disclosure, Field, List, Select, SwitchRow, TextArea } from '../../../ui'
import type { TaskDraft } from './taskDraft'

interface MoreFieldsProps {
  draft: TaskDraft
  change: (patch: Partial<TaskDraft>) => void
}

const PRIORITY_NAMES = ['Обычный', 'Выше обычного', 'Высокий', 'Очень высокий', 'Самый высокий']

const ACTIVITIES: { value: ActivityKind; label: string }[] = [
  { value: 'useful', label: 'Полезная работа' },
  { value: 'unplanned', label: 'Нужное, но не работа (дорога, сборы)' },
  { value: 'rest', label: 'Отдых' },
]

export function MoreFields({ draft, change }: MoreFieldsProps) {
  const timed = draft.type === 'event'
  return (
    <Disclosure title="Дополнительно" testid="task-more">
      <Field label="Заметка">
        {(id) => <TextArea id={id} value={draft.description} onChange={(event) => change({ description: event.target.value })} />}
      </Field>
      <Field label="Приоритет">
        {(id) => (
          <Select id={id} value={draft.priority} onChange={(event) => change({ priority: Number(event.target.value) })}>
            {PRIORITY_LEVELS.map((level) => (
              <option key={level} value={level}>
                {PRIORITY_NAMES[level - 1]} · вес {priorityWeightPercent(level)}%
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Куда засчитывать время">
        {(id) => (
          <Select id={id} value={draft.activity} onChange={(event) => change({ activity: event.target.value as ActivityKind })}>
            {ACTIVITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <List>
        <SwitchRow title="Считать помидорами" checked={draft.pomodoro} onChange={(pomodoro) => change({ pomodoro })} testid="task-pomodoro" />
        {timed && (
          <>
            <SwitchRow
              title="Спрашивать, начали ли"
              secondary="Бот спросит кнопками Да и Нет"
              checked={draft.confirmStart}
              onChange={(confirmStart) => change({ confirmStart })}
              testid="task-confirm-start"
            />
            <SwitchRow
              title="Время из тренировки на браслете"
              checked={draft.measuredBy === 'workout'}
              onChange={(on) => change({ measuredBy: on ? 'workout' : '' })}
              testid="task-measured"
            />
          </>
        )}
        <SwitchRow title="Задача включена" checked={draft.active} onChange={(active) => change({ active })} testid="task-active" />
      </List>
    </Disclosure>
  )
}
