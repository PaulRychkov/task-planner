import { useCallback, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Dialog } from '../ui/Dialog'

interface DirtyGuard {
  requestClose: () => void
  dialog: ReactNode
}

export function useDirtyGuard(dirty: boolean, close: () => void, discard?: () => void): DirtyGuard {
  const [asking, setAsking] = useState(false)
  const requestClose = useCallback(() => {
    if (dirty) setAsking(true)
    else close()
  }, [dirty, close])
  const dialog = asking ? (
    <Dialog
      title="Закрыть без сохранения?"
      testid="dirty-dialog"
      onDismiss={() => setAsking(false)}
      actions={[
        { label: 'Продолжить', variant: 'primary', onSelect: () => setAsking(false), testid: 'dirty-keep' },
        {
          label: 'Закрыть без сохранения',
          variant: 'danger',
          icon: X,
          testid: 'dirty-discard',
          onSelect: () => {
            setAsking(false)
            discard?.()
            close()
          },
        },
      ]}
    >
      Внесённые изменения пропадут.
    </Dialog>
  ) : null
  return { requestClose, dialog }
}
