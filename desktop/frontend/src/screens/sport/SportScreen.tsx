import { useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { DateBadge } from '../../components/wellness/blocks'
import { usePrograms, useSportSummary, useWorkouts } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { daysBetween } from '../../lib/dates'
import { useToday } from '../../lib/useToday'
import { Columns } from '../../shell/Columns'
import { Screen } from '../../shell/Screen'
import { AddAction, Await, Barbell, Button, List, Mark, Row, Section, useDesktop } from '../../ui'
import { setsText } from '../../wellness'
import type { PlannedWorkout, Program, RecordRow, Workout } from '../../wellness'
import { ExercisesPage } from './ExercisesPage'
import { ProgramsPage } from './ProgramsPage'
import { TodayBlock } from './TodayBlock'
import { WeekVolume } from './WeekVolume'
import { WorkoutHistory } from './WorkoutHistory'
import ProgramEditor from './editor/ProgramEditor'
import WorkoutEditor from './editor/WorkoutEditor'
import { dayName, groupsLine, planFor, plannedSets, volumeRows } from './sportData'

interface Editing {
  date: string
  record?: RecordRow<Workout>
  planned?: PlannedWorkout
}

type SubPage = 'program' | 'weights'

const UPCOMING_DAYS = 7
const UPCOMING_FIRST = 3
const noop = (): void => undefined

function UpcomingDays({ days }: { days: PlannedWorkout[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? days : days.slice(0, UPCOMING_FIRST)
  return (
    <Section title="Дальше по программе" testid="sport-upcoming">
      <List>
        {shown.map((p) => {
          const name = dayName(p.title, p.groups)
          const blurb = name.text || (name.label.toLowerCase() === name.names.toLowerCase() ? groupsLine(p.groups) : name.names)
          return (
            <Row
              key={p.date}
              testid="upcoming-day"
              className="py-1"
              prefix={
                <Mark>
                  <DateBadge date={p.date} />
                </Mark>
              }
              title={name.label}
              secondary={blurb}
              value={<span className="text-secondary tabular-nums text-ink2">{setsText(plannedSets(p))}</span>}
              wrap
            />
          )
        })}
      </List>
      {days.length > UPCOMING_FIRST && (
        <Button variant="text" block className="mt-1" onClick={() => setAll(!all)} data-testid="upcoming-more">
          {all ? 'Свернуть' : `Показать всю неделю (${days.length})`}
        </Button>
      )}
    </Section>
  )
}

function SportLinks({
  program,
  weights,
  programTitle,
  onProgram,
  onWeights,
}: {
  program: boolean
  weights: boolean
  programTitle?: string
  onProgram: () => void
  onWeights: () => void
}) {
  if (!program && !weights) return null
  return (
    <Section testid="sport-links">
      <List>
        {program && (
          <Row
            testid="open-program"
            prefix={
              <Mark>
                <ClipboardList size={22} className="text-accent" aria-hidden />
              </Mark>
            }
            title="Программа"
            secondary={programTitle}
            onPress={onProgram}
            chevron
          />
        )}
        {weights && (
          <Row
            testid="open-weights"
            prefix={
              <Mark>
                <Barbell size={22} className="text-accent" aria-hidden />
              </Mark>
            }
            title="Рабочие веса"
            onPress={onWeights}
            chevron
          />
        )}
      </List>
    </Section>
  )
}

export default function SportScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const desktop = useDesktop()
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
      actions={<AddAction label="Записать тренировку" onClick={() => record(summary.data?.next ?? null)} testid={desktop ? 'workout-add' : 'workout-record'} />}
    >
      <Await resource={summary} rows={5}>
        {(data) => {
          const rows = volumeRows(data.week)
          const upcoming = data.planned.slice(doneToday.length === 0 ? 1 : 0).filter((p) => p.date > today && daysBetween(today, p.date) <= UPCOMING_DAYS)
          return (
            <Columns
              side={
                features.on('sport.history') && (
                  <Await resource={workouts} rows={4}>
                    {(list) => <WorkoutHistory workouts={list} weights={weights} onOpen={edit} />}
                  </Await>
                )
              }
            >
              <TodayBlock today={today} next={data.next} doneToday={doneToday} weights={weights} onOpen={edit} />
              <SportLinks
                program={features.on('sport.program')}
                weights={weights}
                programTitle={data.program?.data.title}
                onProgram={() => setSubPage('program')}
                onWeights={() => setSubPage('weights')}
              />
              {upcoming.length > 0 && <UpcomingDays days={upcoming} />}
              {features.on('sport.volume') && rows.length > 0 && <WeekVolume summary={data} />}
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
