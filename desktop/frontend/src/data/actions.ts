import { useCallback, useState } from 'react'
import { errorText } from '../lib/errors'
import { toast } from '../ui/toastStore'
import { invalidate } from './resource'

interface ActionOptions {
  done?: string
  fail?: string
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const run = useCallback(async function run<T>(work: () => Promise<T>, options: ActionOptions = {}): Promise<T | undefined> {
    setBusy(true)
    try {
      const result = await work()
      invalidate()
      if (options.done) toast.show(options.done)
      return result
    } catch (error) {
      toast.show(`${options.fail ?? 'Не удалось выполнить'}: ${errorText(error)}`)
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])
  return { run, busy }
}
