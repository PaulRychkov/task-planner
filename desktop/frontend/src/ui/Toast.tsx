import { toast, useToastMessage } from './toastStore'

export function ToastHost() {
  const message = useToastMessage()
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-[60] flex justify-center px-4 md:bottom-6">
      <div
        role="status"
        aria-live="polite"
        data-testid="toast"
        className="pointer-events-auto flex max-w-md animate-fade-in items-center gap-3 rounded-xl bg-ink py-3 pl-4 pr-2 text-body text-white shadow-float"
      >
        <span className="min-w-0 flex-1 break-words">{message.text}</span>
        {message.action && (
          <button
            type="button"
            className="min-h-control shrink-0 rounded-xl px-3 font-medium text-light md:min-h-control-md"
            onClick={() => {
              message.action?.onSelect()
              toast.hide()
            }}
          >
            {message.action.label}
          </button>
        )}
      </div>
    </div>
  )
}
