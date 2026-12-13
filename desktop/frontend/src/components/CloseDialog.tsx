import { useEffect } from 'react'
import { androidHost, exitCompletely, turnOff, type CloseQuestion } from '../lifecycle'

const CLOSE_TEXT = androidHost
  ? 'Приложение и строка в шторке не появятся, пока не откроешь его снова. Синхронизация задач продолжится в фоне.'
  : 'Окно не вернётся само, пока не откроешь приложение снова. Задачи хранятся на сервере: данные и напоминания бота продолжат работать.'

const EXIT_TEXT = androidHost
  ? 'Не будет ни строки в шторке, ни синхронизации, пока не откроешь приложение снова.'
  : 'Приложение не будет работать даже в фоне, пока не откроешь его снова. Задачи останутся на сервере.'

export default function CloseDialog({ question, onDone }: { question: CloseQuestion; onDone: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDone])

  const run = (action: () => void) => {
    action()
    onDone()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onDone}>
      <div
        role="dialog"
        aria-modal="true"
        data-testid="close-dialog"
        className="card w-full max-w-sm p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-semibold">{question === 'close' ? 'Выключить задачи?' : 'Выключить полностью?'}</h2>
        <p className="mt-2 text-sm text-muted">{question === 'close' ? CLOSE_TEXT : EXIT_TEXT}</p>
        <div className="mt-5 flex flex-col gap-2">
          {question === 'close' && (
            <button data-testid="close-turn-off" className="btn-primary justify-center" onClick={() => run(turnOff)}>
              Выключить задачи
            </button>
          )}
          {(question === 'exit' || androidHost) && (
            <button
              data-testid="close-exit"
              className="btn justify-center border border-danger text-danger hover:bg-danger hover:text-white"
              onClick={() => run(exitCompletely)}
            >
              Выключить полностью
            </button>
          )}
          <button data-testid="close-cancel" className="btn-ghost justify-center" onClick={onDone}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  )
}
