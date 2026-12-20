import { useEffect, useState } from 'react'
import { nowMinutes, todayISO } from './dates'

const CHECK_MS = 30000

function useTicking<T>(read: () => T): T {
  const [value, setValue] = useState(read)
  useEffect(() => {
    const refresh = () => setValue(read())
    const timer = setInterval(refresh, CHECK_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [read])
  return value
}

export function useToday(): string {
  return useTicking(todayISO)
}

export function useNowMinutes(): number {
  return useTicking(nowMinutes)
}
