import { useState } from 'react'
import { CalendarClock, RotateCcw, Trash2 } from 'lucide-react'
import { useAction } from '../../data/actions'
import { dayMonth, toISO } from '../../lib/dates'
import { clock, num, wellness } from '../../wellness'
import type { Goal, GoalView } from '../../wellness'
import { Pill, PillRow } from '../../components/wellness/blocks'
import { Button, Dialog, List, Progress, Row, Section, Sheet, cn, toast } from '../../ui'
import { STATUS_TEXT, areaTitle, deadlineOf, has, isDone } from './goalData'

interface GoalSheetProps {
  view: GoalView
  onEdit: (view: GoalView) => void
  onClose: () => void
}

function Journal({ goal }: { goal: Goal }) {
  if (goal.log.length === 0) return null
  return (
    <Section title="Журнал" count={goal.log.length} testid="goal-log">
      <List>
        {[...goal.log].reverse().map((n, i) => (
          <Row
            key={`${n.at}-${i}`}
            testid="goal-log-entry"
            title={n.text}
            wrap
            value={has(n.value) ? `${num(n.value, 1)} ${goal.unit ?? ''}`.trim() : undefined}
            secondary={`${dayMonth(toISO(new Date(n.at)))}, ${clock(n.at)}${n.by === 'bot' ? ' · бот' : ''}`}
          />
        ))}
      </List>
    </Section>
  )
}

const FIGURE_COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' }

function Figures({ goal }: { goal: Goal }) {
  const items: { label: string; value: number }[] = []
  if (has(goal.start)) items.push({ label: 'Было', value: goal.start })
  if (has(goal.current)) items.push({ label: 'Сейчас', value: goal.current })
  if (has(goal.target)) items.push({ label: 'Нужно', value: goal.target })
  if (items.length === 0) return null
  return (
    <dl className={cn('mt-4 grid gap-2', FIGURE_COLUMNS[items.length])}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-xl bg-fill px-3 py-2">
          <dt className="text-caption text-muted">{item.label}</dt>
          <dd className="break-words text-section font-semibold tabular-nums text-ink">
            {num(item.value, 1)}
            {goal.unit && <span className="ml-1 text-secondary font-normal text-muted">{goal.unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Facts({ view }: { view: GoalView }) {
  const g = view.goal
  const showProgress = g.status === 'active' && view.progress !== null
  return (
    <>
      <PillRow>
        <Pill tone={g.status === 'active' ? 'accent' : 'plain'}>{STATUS_TEXT[g.status]}</Pill>
        <Pill>{areaTitle(g.area)}</Pill>
        {g.author === 'bot' && <Pill>Записал бот</Pill>}
      </PillRow>
      {showProgress && view.progress !== null && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-big font-semibold tabular-nums text-ink">{Math.round(view.progress * 100)} %</span>
            <span className="text-secondary text-muted">пути к цели</span>
          </div>
          <div className="mt-2">
            <Progress value={view.progress} target={1} tone={isDone(view) ? 'ok' : 'plain'} label={g.title} />
          </div>
        </div>
      )}
      <Figures goal={g} />
      {g.deadline && (
        <p className="mt-4 flex items-start gap-2 text-body text-ink2">
          <CalendarClock size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 break-words">{deadlineOf(view)}</span>
        </p>
      )}
      {g.details && <p className="mt-4 whitespace-pre-line break-words text-body text-ink">{g.details}</p>}
    </>
  )
}

export function GoalSheet({ view, onEdit, onClose }: GoalSheetProps) {
  const g = view.goal
  const active = g.status === 'active'
  const { run, busy } = useAction()
  const [removing, setRemoving] = useState(false)

  const setStatus = async (status: Goal['status'], done: string) => {
    const saved = await run(() => wellness.update('goal', view.id, { data: { ...g, status } }), { done, fail: 'Не удалось изменить цель' })
    if (saved && status !== 'active') onClose()
  }
  const remove = async () => {
    setRemoving(false)
    const removed = await run(() => wellness.remove('goal', view.id).then(() => true), { fail: 'Не удалось удалить цель' })
    if (!removed) return
    toast.show('Цель удалена')
    onClose()
  }

  return (
    <Sheet
      title={g.title}
      size="form"
      onClose={onClose}
      testid="goal-sheet"
      footer={
        active ? (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" disabled={busy} onClick={() => void setStatus('done', 'Цель достигнута')} data-testid="goal-done">
                Достигнута
              </Button>
              <Button variant="tonal" className="flex-1" disabled={busy} onClick={() => onEdit(view)} data-testid="goal-edit">
                Изменить
              </Button>
            </div>
            <Button variant="text" disabled={busy} onClick={() => void setStatus('dropped', 'Цель убрана из активных')} data-testid="goal-drop">
              Больше не нужна
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button variant="primary" icon={RotateCcw} className="flex-1" disabled={busy} onClick={() => void setStatus('active', 'Цель снова в работе')} data-testid="goal-restore">
              Вернуть
            </Button>
            <Button variant="danger" icon={Trash2} disabled={busy} onClick={() => setRemoving(true)} data-testid="goal-remove">
              Удалить
            </Button>
          </div>
        )
      }
    >
      <div className="px-4 pb-4 pt-2 md:px-6">
        <Facts view={view} />
        <Journal goal={g} />
      </div>
      {removing && (
        <Dialog
          title="Удалить цель?"
          testid="delete-dialog"
          onDismiss={() => setRemoving(false)}
          actions={[
            { label: 'Удалить', variant: 'danger', icon: Trash2, onSelect: () => void remove(), testid: 'delete-confirm' },
            { label: 'Не удалять', variant: 'text', onSelect: () => setRemoving(false), testid: 'delete-cancel' },
          ]}
        >
          Цель и её журнал пропадут.
        </Dialog>
      )}
    </Sheet>
  )
}
