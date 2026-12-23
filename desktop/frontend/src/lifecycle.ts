import { useCallback, useEffect, useState } from 'react'

export interface PhoneCheck {
  id: string
  title: string
  state: 'ok' | 'missing' | 'warn' | 'unknown'
  detail: string
  action: string
  required: boolean
}

interface AndroidHost {
  openSync(): void
  selfRestore(): boolean
  setSelfRestore(on: boolean): void
  closeApp(): void
  turnOff(): void
  exitApp(): void
  checks(): string
  openCheck(id: string): void
}

interface WailsRuntime {
  EventsOn(name: string, callback: () => void): () => void
}

export const androidHost = (window as unknown as { AndroidHost?: AndroidHost }).AndroidHost

const wails = (window as unknown as { runtime?: WailsRuntime }).runtime
const desktop = window.go?.main?.App

export const hasLifecycle = desktop !== undefined || androidHost !== undefined

export type CloseQuestion = 'close' | 'exit'

async function readSelfRestore(): Promise<boolean> {
  if (androidHost) return androidHost.selfRestore()
  return desktop ? desktop.GetSelfRestore() : true
}

async function writeSelfRestore(on: boolean): Promise<boolean> {
  if (androidHost) {
    androidHost.setSelfRestore(on)
    return androidHost.selfRestore()
  }
  return desktop ? desktop.SetSelfRestore(on) : on
}

export function turnOff() {
  if (androidHost) androidHost.turnOff()
  else void desktop?.Exit()
}

export function exitCompletely() {
  if (androidHost) androidHost.exitApp()
  else void desktop?.Exit()
}

function hide() {
  if (androidHost) androidHost.closeApp()
  else void desktop?.CloseWindow()
}

function listen(wailsEvent: string, pageEvent: string, callback: () => void): () => void {
  const off = wails?.EventsOn(wailsEvent, callback)
  window.addEventListener(pageEvent, callback)
  return () => {
    off?.()
    window.removeEventListener(pageEvent, callback)
  }
}

export const onResumed = (callback: () => void) => listen('app:resumed', 'app-resumed', callback)

export function useLifecycle() {
  const [selfRestore, setSelfRestore] = useState(true)
  const [question, setQuestion] = useState<CloseQuestion | null>(null)

  useEffect(() => {
    if (!hasLifecycle) return
    readSelfRestore()
      .then(setSelfRestore)
      .catch(() => undefined)
    return listen('app:ask-close', 'app-ask-close', () => setQuestion('close'))
  }, [])

  const change = useCallback((on: boolean) => {
    void writeSelfRestore(on).then(setSelfRestore)
  }, [])

  const close = useCallback(() => {
    if (selfRestore) hide()
    else setQuestion('close')
  }, [selfRestore])

  return { selfRestore, change, question, ask: setQuestion, close }
}

export type LifecycleControl = ReturnType<typeof useLifecycle>

export const needsAttention = (check: PhoneCheck): boolean => check.state === 'missing'

export function usePhoneChecks(): PhoneCheck[] {
  const [checks, setChecks] = useState<PhoneCheck[]>([])
  useEffect(() => {
    const host = androidHost
    if (!host) return
    const read = () => {
      try {
        setChecks(JSON.parse(host.checks()) as PhoneCheck[])
      } catch {
        setChecks([])
      }
    }
    read()
    const timer = setInterval(read, 15000)
    const off = onResumed(read)
    return () => {
      clearInterval(timer)
      off()
    }
  }, [])
  return checks
}
