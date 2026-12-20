import { useCallback, useEffect, useMemo, useState } from 'react'
import { invalidate, useResource } from './data/resource'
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

function withSwitch(list: Feature[], key: string, on: boolean): Feature[] {
  const changed = list.map((f) => (f.key === key ? { ...f, on } : f))
  const enabled = new Set(changed.filter((f) => f.on).map((f) => f.key))
  return changed.map((f) => ({ ...f, active: f.on && (!f.parent || enabled.has(f.parent)) }))
}

export function useFeatures(): FeatureSwitches {
  const resource = useResource('features', () => wellness.features())
  const [cached] = useState(remembered)
  const [local, setLocal] = useState<Feature[] | null>(null)
  const list = local ?? resource.data ?? cached

  useEffect(() => {
    if (!resource.data) return
    setLocal(null)
    localStorage.setItem(CACHE, JSON.stringify(resource.data))
  }, [resource.data])

  const change = useCallback(
    (key: string, on: boolean) => {
      setLocal(withSwitch(list, key, on))
      wellness
        .switchFeature(key, on)
        .then((next) => {
          setLocal(next)
          invalidate()
        })
        .catch(() => {
          setLocal(null)
          invalidate()
        })
    },
    [list],
  )

  const reload = useCallback(() => void resource.refetch(), [resource])

  return useMemo(() => {
    const active = new Set(list.filter((f) => f.active).map((f) => f.key))
    return { list, change, reload, on: (key: string) => active.has(key) }
  }, [list, change, reload])
}
