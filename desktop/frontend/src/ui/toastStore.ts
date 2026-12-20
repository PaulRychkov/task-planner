import { createStore, useStore } from '../lib/store'

export interface ToastAction {
  label: string
  onSelect: () => void
}

export interface ToastMessage {
  id: number
  text: string
  action?: ToastAction
}

const DURATION_MS = 5000

const store = createStore<ToastMessage | null>(null)
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined

export const toast = {
  show(text: string, action?: ToastAction): void {
    clearTimeout(timer)
    store.set({ id: nextId++, text, action })
    timer = setTimeout(() => store.set(null), DURATION_MS)
  },
  hide(): void {
    clearTimeout(timer)
    store.set(null)
  },
}

export const useToastMessage = (): ToastMessage | null => useStore(store)
