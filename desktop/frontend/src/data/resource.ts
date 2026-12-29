import { useEffect, useRef, useSyncExternalStore } from 'react'
import { errorText } from '../lib/errors'

interface State<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refreshing: boolean
}

interface Entry {
  key: string
  state: State<unknown>
  load: () => Promise<unknown>
  listeners: Set<() => void>
  stale: boolean
  inflight: boolean
  turn: number
  subscribe: (listener: () => void) => () => void
  snapshot: () => State<unknown>
}

export interface Resource<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refreshing: boolean
  refetch: () => Promise<void>
}

const REFETCH_DELAY_MS = 25

const entries = new Map<string, Entry>()
const pending = new Set<Entry>()
let flushTimer: ReturnType<typeof setTimeout> | undefined

const refreshers = new Set<() => void>()
const idleState: State<unknown> = { data: undefined, error: null, loading: false, refreshing: false }

const idleEntry: Entry = {
  key: '',
  state: idleState,
  load: () => Promise.resolve(undefined),
  listeners: new Set(),
  stale: false,
  inflight: false,
  turn: 0,
  subscribe: () => () => undefined,
  snapshot: () => idleState,
}

export interface Held {
  changedAt: number
  loadedAt: number
}

let held: Held = { changedAt: 0, loadedAt: 0 }
const heldListeners = new Set<() => void>()

function changedAtOf(item: unknown): number {
  const record = item as { updated_at?: string; created_at?: string; task?: { updated_at?: string } } | null
  return Date.parse(record?.updated_at ?? record?.task?.updated_at ?? record?.created_at ?? '') || 0
}

function keep(key: string, data: unknown): void {
  if (key === 'link') return
  const items = Array.isArray(data) ? data : []
  const changedAt = items.reduce<number>((latest, item) => Math.max(latest, changedAtOf(item)), held.changedAt)
  held = { changedAt, loadedAt: Date.now() }
  heldListeners.forEach((listener) => listener())
}

const watchHeld = (listener: () => void) => {
  heldListeners.add(listener)
  return () => {
    heldListeners.delete(listener)
  }
}

export const useHeld = (): Held => useSyncExternalStore(watchHeld, () => held)

function createEntry(key: string): Entry {
  const entry: Entry = {
    key,
    state: { data: undefined, error: null, loading: true, refreshing: false },
    load: () => Promise.resolve(undefined),
    listeners: new Set(),
    stale: true,
    inflight: false,
    turn: 0,
    subscribe: (listener) => {
      entry.listeners.add(listener)
      return () => entry.listeners.delete(listener)
    },
    snapshot: () => entry.state,
  }
  return entry
}

function setState(entry: Entry, state: State<unknown>): void {
  entry.state = state
  entry.listeners.forEach((listener) => listener())
}

async function fetchEntry(entry: Entry): Promise<void> {
  const turn = ++entry.turn
  entry.stale = false
  const first = entry.state.data === undefined
  entry.inflight = true
  setState(entry, { ...entry.state, loading: first, refreshing: !first })
  try {
    const data = await entry.load()
    if (turn === entry.turn) {
      keep(entry.key, data)
      setState(entry, { data, error: null, loading: false, refreshing: false })
    }
  } catch (error) {
    if (turn === entry.turn) setState(entry, { ...entry.state, error: errorText(error), loading: false, refreshing: false })
  } finally {
    if (turn === entry.turn) entry.inflight = false
  }
}

function flush(): void {
  flushTimer = undefined
  for (const entry of pending) void fetchEntry(entry)
  pending.clear()
}

export function invalidate(): void {
  refreshers.forEach((refresh) => refresh())
  for (const entry of entries.values()) {
    entry.stale = true
    if (entry.listeners.size > 0) pending.add(entry)
  }
  if (pending.size > 0 && flushTimer === undefined) flushTimer = setTimeout(flush, REFETCH_DELAY_MS)
}

export function useResource<T>(key: string | null, load: () => Promise<T>): Resource<T> {
  let entry = idleEntry
  if (key !== null) {
    entry = entries.get(key) ?? createEntry(key)
    entries.set(key, entry)
    entry.load = load
  }
  const state = useSyncExternalStore(entry.subscribe, entry.snapshot) as State<T>
  useEffect(() => {
    if (key !== null && !entry.inflight) void fetchEntry(entry)
  }, [key, entry])
  return {
    data: state.data,
    error: state.error,
    loading: state.loading,
    refreshing: state.refreshing,
    refetch: () => (key === null ? Promise.resolve() : fetchEntry(entry)),
  }
}

export function useOnInvalidate(callback: () => void): void {
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => {
    const refresh = () => latest.current()
    refreshers.add(refresh)
    return () => {
      refreshers.delete(refresh)
    }
  }, [])
}
