import { androidHost, exitCompletely, turnOff, type CloseQuestion } from '../lifecycle'
import { Power } from 'lucide-react'
import { Dialog, type DialogAction } from '../ui'

const CLOSE_TEXT = androidHost
  ? 'Приложение и строка в шторке не появятся, пока вы не откроете его снова. Синхронизация задач продолжится в фоне.'
  : 'Окно не вернётся само, пока вы не откроете приложение снова. Задачи хранятся на сервере: данные и напоминания бота продолжат работать.'

const EXIT_TEXT = androidHost
  ? 'Не будет ни строки в шторке, ни синхронизации, пока вы не откроете приложение снова.'
  : 'Приложение не будет работать даже в фоне, пока вы не откроете его снова. Задачи останутся на сервере.'

interface CloseDialogProps {
  question: CloseQuestion
  onDone: () => void
}

export function CloseDialog({ question, onDone }: CloseDialogProps) {
  const run = (action: () => void) => () => {
    action()
    onDone()
  }
  const actions: DialogAction[] = [
    ...(question === 'close' ? [{ label: 'Выключить задачи', variant: 'primary' as const, onSelect: run(turnOff), testid: 'close-turn-off' }] : []),
    ...(question === 'exit' || androidHost
      ? [{ label: 'Выключить полностью', variant: 'danger' as const, icon: Power, onSelect: run(exitCompletely), testid: 'close-exit' }]
      : []),
    { label: 'Отмена', variant: 'text', onSelect: onDone, testid: 'close-cancel' },
  ]
  return (
    <Dialog title={question === 'close' ? 'Выключить задачи?' : 'Выключить полностью?'} actions={actions} onDismiss={onDone} testid="close-dialog">
      {question === 'close' ? CLOSE_TEXT : EXIT_TEXT}
    </Dialog>
  )
}
