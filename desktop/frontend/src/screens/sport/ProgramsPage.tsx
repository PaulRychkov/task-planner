import { Pencil, Plus } from 'lucide-react'
import { usePrograms } from '../../data/queries'
import type { Program, RecordRow } from '../../wellness'
import { Await, Button, Empty, List, Page, Row, Section } from '../../ui'
import { groupsLine } from './sportData'

interface ProgramsPageProps {
  onEdit: (record?: RecordRow<Program>) => void
  onClose: () => void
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
            <div className="-mx-4 md:mx-0">
              {list.map((p) => (
                <Section
                  key={p.id}
                  testid="program-card"
                  title={
                    <>
                      {p.data.title}
                      {p.data.active && <span className="ml-2 text-secondary font-normal text-muted">текущая</span>}
                    </>
                  }
                  action={
                    <Button variant="text" icon={Pencil} onClick={() => onEdit(p)} data-testid="program-edit">
                      Изменить
                    </Button>
                  }
                >
                  <List>
                    {p.data.days.map((d, index) => (
                      <Row key={index} testid="program-day-row" title={`${index + 1}. ${d.title}`} secondary={groupsLine(d.groups) || 'групп нет'} />
                    ))}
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
