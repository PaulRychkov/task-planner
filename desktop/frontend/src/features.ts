import { useCallback, useEffect, useMemo, useState } from 'react'
import { wellness, type Feature } from './wellness'

export interface FeatureSwitches {
  list: Feature[]
  on: (key: string) => boolean
  change: (key: string, on: boolean) => void
  reload: () => void
}

const CACHE = 'features'

function remembered(): Feature[] {
  try {
    return JSON.parse(localStorage.getItem(CACHE) ?? '[]') as Feature[]
  } catch {
    return []
  }
}

export function useFeatures(): FeatureSwitches {
  const [list, setList] = useState<Feature[]>(remembered)
  useEffect(() => {
    if (list.length > 0) localStorage.setItem(CACHE, JSON.stringify(list))
  }, [list])
  const reload = useCallback(() => {
    wellness
      .features()
      .then(setList)
      .catch(() => undefined)
  }, [])
  useEffect(reload, [reload])
  const change = useCallback(
    (key: string, on: boolean) => {
      setList((prev) => prev.map((f) => (f.key === key ? { ...f, on } : f)))
      wellness.switchFeature(key, on).then(setList).catch(reload)
    },
    [reload],
  )
  return useMemo(() => {
    const active = new Set(list.filter((f) => f.active).map((f) => f.key))
    return { list, change, reload, on: (key: string) => active.has(key) }
  }, [list, change, reload])
}
