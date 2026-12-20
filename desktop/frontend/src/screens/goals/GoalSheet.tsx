import { useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { useAction } from '../../data/actions'
import { dayMonth, toISO } from '../../lib/dates'
import { clock, num, wellness } from '../../wellness'
import type { Goal, GoalView } from '../../wellness'
import { Button, Dialog, List, Progress, Row, Section, Sheet, toast } from '../../ui'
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

function Facts({ view }: { view: GoalView }) {
  const g = view.goal
  const unit = g.unit ? ` ${g.unit}` : ''
  const facts: { label: string; value: string }[] = []
  if (has(g.start)) facts.push({ label: 'Было', value: `${num(g.start, 1)}${unit}` })
  if (has(g.current)) facts.push({ label: 'Сейчас', value: `${num(g.current, 1)}${unit}` })
  if (has(g.target)) facts.push({ label: 'Нужно', value: `${num(g.target, 1)}${unit}` })
  return (
    <>
      <List>
        <Row title="Состояние" value={STATUS_TEXT[g.status]} dense />
        <Row title="Сфера" value={areaTitle(g.area)} dense />
        {g.author === 'bot' && <Row title="Записал" value="бот" dense />}
        {facts.map((f) => (
          <Row key={f.label} title={f.label} value={f.value} dense />
        ))}
        {g.deadline && <Row title="Срок" value={deadlineOf(view).replace('До ', '')} dense />}
      </List>
      {g.status === 'active' && view.progress !== null && (
        <div className="px-4 pt-3 md:px-0">
          <Progress value={view.progress} target={1} tone={isDone(view) ? 'ok' : 'plain'} label={g.title} />
          <p className="mt-1 text-secondary text-muted">{Math.round(view.progress * 100)} % пути к цели</p>
        </div>
      )}
      {g.details && <p className="whitespace-pre-line px-4 pt-3 text-body text-ink md:px-0">{g.details}</p>}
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
      <div className="pb-4 pt-2 md:px-6">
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
