import { useMemo, useState } from 'react'
import { List, Button, Empty, Notice, Row, Section, Select } from '../../ui'
import type { RecordRow, Workout } from '../../wellness'
import { workoutLine } from './sportData'

interface WorkoutHistoryProps {
  workouts: RecordRow<Workout>[]
  onOpen: (record: RecordRow<Workout>) => void
}

const PAGE_SIZE = 20
const SERVER_LIMIT = 500

export function WorkoutHistory({ workouts, onOpen }: WorkoutHistoryProps) {
  const [group, setGroup] = useState('')
  const [shown, setShown] = useState(PAGE_SIZE)
  const groups = useMemo(() => [...new Set(workouts.flatMap((w) => w.data.groups.filter((g) => !g.skipped).map((g) => g.name)))], [workouts])
  const list = group ? workouts.filter((w) => w.data.groups.some((g) => !g.skipped && g.name === group)) : workouts

  return (
    <Section title="История" count={list.length} testid="sport-history">
      {groups.length > 0 && (
        <div className="px-4 pb-2 md:w-64 md:px-0">
          <Select aria-label="Группа мышц" value={group} data-testid="history-group" onChange={(event) => setGroup(event.target.value)}>
            <option value="">Все группы</option>
            {groups.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {list.length === 0 ? (
        <Empty testid="history-empty" title="Тренировок пока нет">
          Запишите первую кнопкой выше или расскажите боту.
        </Empty>
      ) : (
        <List>
          {list.slice(0, shown).map((w) => (
            <Row key={w.id} testid="workout-card" title={w.data.title} secondary={workoutLine(w)} onPress={() => onOpen(w)} chevron />
          ))}
        </List>
      )}
      {list.length > shown && (
        <div className="px-4 pt-3 md:px-0">
          <Button variant="tonal" block onClick={() => setShown(shown + PAGE_SIZE)} data-testid="history-more">
            Показать ещё
          </Button>
        </div>
      )}
      {workouts.length >= SERVER_LIMIT && (
        <div className="pt-3">
          <Notice tone="info" testid="history-limit">
            Показаны {SERVER_LIMIT} записей, более ранние не загружены.
          </Notice>
        </div>
      )}
    </Section>
  )
}
