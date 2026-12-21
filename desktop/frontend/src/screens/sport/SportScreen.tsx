import { useState } from 'react'
import { Plus } from 'lucide-react'
import { usePrograms, useSportSummary, useWorkouts } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { fromISO, weekdayOf } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { Await, Button, List, Progress, Row, Section } from '../../ui'
import type { PlannedWorkout, Program, RecordRow, SportSummary, Workout } from '../../wellness'
import { ExercisesPage } from './ExercisesPage'
import { ProgramsPage } from './ProgramsPage'
import { TodayBlock } from './TodayBlock'
import { WorkoutHistory } from './WorkoutHistory'
import ProgramEditor from './editor/ProgramEditor'
import WorkoutEditor from './editor/WorkoutEditor'
import { groupsLine, planFor, volumeRows, volumeValue } from './sportData'

interface Editing {
  date: string
  record?: RecordRow<Workout>
  planned?: PlannedWorkout
}

type SubPage = 'program' | 'weights'

const UPCOMING_SHOWN = 7
const noop = (): void => undefined

function WeekFooter({ summary }: { summary: SportSummary }) {
  const sets = summary.week.reduce((n, g) => n + g.sets, 0)
  const parts = [`Тренировок за 7 дней: ${summary.workouts}`, `подходов: ${sets}`]
  if (summary.streak > 1) parts.push(`серия: ${summary.streak}`)
  return (
    <p data-testid="week-summary" className="pt-2 text-secondary text-muted">
      {parts.join(' · ')}
    </p>
  )
}

export default function SportScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const summary = useSportSummary()
  const workouts = useWorkouts()
  const programs = usePrograms()
  const [editing, setEditing] = useState<Editing | null>(null)
  const [subPage, setSubPage] = useState<SubPage | null>(null)
  const [programEdit, setProgramEdit] = useState<{ record?: RecordRow<Program> } | null>(null)
  const weights = features.on('sport.weights')
  const doneToday = (workouts.data ?? []).filter((w) => w.date === today)

  const record = (next: PlannedWorkout | null) =>
    setEditing({ date: today, planned: doneToday.length === 0 ? (next ?? undefined) : undefined })
  const edit = (w: RecordRow<Workout>) => setEditing({ date: w.date ?? today, record: w, planned: planFor(w, programs.data ?? [], today) })

  return (
    <Screen
      testid="sport-view"
      title="Спорт"
      width="wide"
      actions={
        <Button variant="primary" icon={Plus} className="hidden md:inline-flex" onClick={() => record(summary.data?.next ?? null)} data-testid="workout-add">
          Записать тренировку
        </Button>
      }
    >
      <Await resource={summary} rows={5}>
        {(data) => {
          const rows = volumeRows(data.week)
          const upcoming = data.planned.slice(doneToday.length === 0 ? 1 : 0, UPCOMING_SHOWN)
          return (
            <Columns
              side={
                <>
                  {features.on('sport.history') && (
                    <Await resource={workouts} rows={4}>
                      {(list) => <WorkoutHistory workouts={list} onOpen={edit} />}
                    </Await>
                  )}
                  <Section testid="sport-links">
                    <List>
                      {features.on('sport.program') && (
                        <Row
                          testid="open-program"
                          title="Программа"
                          value={data.program?.data.title}
                          onPress={() => setSubPage('program')}
                          chevron
                        />
                      )}
                      {weights && <Row testid="open-weights" title="Рабочие веса" onPress={() => setSubPage('weights')} chevron />}
                    </List>
                  </Section>
                </>
              }
            >
              <TodayBlock today={today} next={data.next} doneToday={doneToday} onRecord={() => record(data.next)} onOpen={edit} />
              {upcoming.length > 0 && (
                <Section title="Дальше по программе" testid="sport-upcoming">
                  <List>
                    {upcoming.map((p) => (
                      <Row
                        key={p.date}
                        testid="upcoming-day"
                        leading={
                          <span className="w-14 text-left text-secondary tabular-nums text-ink2">
                            {weekdayOf(p.date)}, {fromISO(p.date).getDate()}
                          </span>
                        }
                        title={p.title}
                        secondary={groupsLine(p.groups)}
                      />
                    ))}
                  </List>
                </Section>
              )}
              {features.on('sport.volume') && rows.length > 0 && (
                <Section title="Подходы за неделю" testid="sport-volume">
                  <List>
                    {rows.map((r) => (
                      <Row
                        key={r.group}
                        testid="volume-row"
                        title={
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 break-words">{r.group}</span>
                            <span className="shrink-0 tabular-nums text-muted">{volumeValue(r)}</span>
                          </span>
                        }
                        secondary={
                          r.planned > 0 ? (
                            <span className="mt-2 block">
                              <Progress value={r.sets} target={r.planned} thin tone={r.sets >= r.planned ? 'ok' : 'plain'} label={r.group} />
                            </span>
                          ) : undefined
                        }
                      />
                    ))}
                  </List>
                  <WeekFooter summary={data} />
                </Section>
              )}
            </Columns>
          )
        }}
      </Await>
      {editing && (
        <WorkoutEditor date={editing.date} record={editing.record} planned={editing.planned} weights={weights} onClose={() => setEditing(null)} onSaved={noop} />
      )}
      {subPage === 'program' && <ProgramsPage onEdit={(r) => setProgramEdit({ record: r })} onClose={() => setSubPage(null)} />}
      {subPage === 'weights' && <ExercisesPage onClose={() => setSubPage(null)} />}
      {programEdit && <ProgramEditor record={programEdit.record} onClose={() => setProgramEdit(null)} onSaved={noop} />}
    </Screen>
  )
}
