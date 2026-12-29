import { useCallback, useSyncExternalStore } from 'react'

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', listener)
      return () => list.removeEventListener('change', listener)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

const SIDEWAYS = '(min-width: 600px) and (max-height: 500px)'

export const useDesktop = (): boolean => useMedia(`(min-width: 768px), ${SIDEWAYS}`)

export const useShort = (): boolean => useMedia(SIDEWAYS)
