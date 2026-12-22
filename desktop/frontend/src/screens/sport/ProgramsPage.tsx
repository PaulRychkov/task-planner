import { Pencil, Plus } from 'lucide-react'
import { usePrograms } from '../../data/queries'
import { plural, setsText } from '../../wellness'
import type { Program, RecordRow } from '../../wellness'
import { Pill } from '../../components/wellness/blocks'
import { Await, Button, Empty, List, Page, Row, Section } from '../../ui'
import { dayName, groupsLine } from './sportData'
import { DayTitle } from './WorkoutRow'

interface ProgramsPageProps {
  onEdit: (record?: RecordRow<Program>) => void
  onClose: () => void
}

function scheduleLine(program: Program): string {
  const count = program.days.length
  const days = `${count} ${plural(count, 'день', 'дня', 'дней')}`
  return program.schedule.mode === 'weekdays' ? `По дням недели · ${days}` : `По кругу · ${days}`
}

function DayNumber({ number }: { number: number }) {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-tint text-secondary font-semibold tabular-nums text-ink">{number}</span>
  )
}

export function ProgramsPage({ onEdit, onClose }: ProgramsPageProps) {
  const programs = usePrograms()
  return (
    <Page
      title="Программа тренировок"
      onClose={onClose}
      testid="programs-page"
      footer={
        <Button variant="primary" icon={Plus} className="flex-1 md:flex-none" onClick={() => onEdit()} data-testid="program-add">
          Новая программа
        </Button>
      }
    >
      <Await resource={programs}>
        {(list) =>
          list.length === 0 ? (
            <Empty testid="programs-empty" title="Программы пока нет">
              Создайте программу: дни, группы мышц и подходы. По ней приложение подскажет тренировку на сегодня.
            </Empty>
          ) : (
            <div>
              {list.map((p) => (
                <Section
                  key={p.id}
                  testid="program-card"
                  title={p.data.title}
                  action={
                    <Button variant="text" icon={Pencil} onClick={() => onEdit(p)} data-testid="program-edit">
                      Изменить
                    </Button>
                  }
                >
                  <div className="-mt-1 flex flex-wrap items-center gap-2 px-1 pb-2 md:px-0">
                    {p.data.active && <Pill tone="accent">текущая</Pill>}
                    <span className="text-secondary text-muted">{scheduleLine(p.data)}</span>
                  </div>
                  <List>
                    {p.data.days.map((d, index) => {
                      const name = dayName(d.title, d.groups)
                      const blurb = name.text || (name.label.toLowerCase() === name.names.toLowerCase() ? groupsLine(d.groups) : name.names)
                      const sets = d.groups.reduce((n, g) => n + g.sets, 0)
                      return (
                        <Row
                          key={index}
                          testid="program-day-row"
                          leading={<DayNumber number={index + 1} />}
                          title={<DayTitle label={name.label} sets={d.groups.length > 0 ? setsText(sets) : ''} />}
                          secondary={d.groups.length > 0 ? blurb : 'групп нет'}
                          wrap
                        />
                      )
                    })}
                  </List>
                </Section>
              ))}
            </div>
          )
        }
      </Await>
    </Page>
  )
}
