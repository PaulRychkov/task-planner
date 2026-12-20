import { useEffect } from 'react'
import { api } from '../api'
import { onResumed } from '../lifecycle'
import { createStore, useStore } from '../lib/store'
import { invalidate } from './resource'

const ONLINE_POLL_MS = 15000
const OFFLINE_POLL_MS = 4000

const online = createStore(true)

export async function checkConnection(): Promise<void> {
  const next = await api.health()
  const changed = next !== online.get()
  online.set(next)
  if (changed && next) invalidate()
}

async function poll(): Promise<void> {
  await checkConnection()
  if (online.get() && document.visibilityState === 'visible') invalidate()
}

export const useOnline = (): boolean => useStore(online)

export function useConnectionWatch(): void {
  const isOnline = useOnline()
  useEffect(() => {
    void checkConnection()
    const timer = setInterval(() => void poll(), isOnline ? ONLINE_POLL_MS : OFFLINE_POLL_MS)
    return () => clearInterval(timer)
  }, [isOnline])
  useEffect(() => {
    const refresh = () => {
      void checkConnection()
      invalidate()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    const off = onResumed(refresh)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      off()
    }
  }, [])
}
