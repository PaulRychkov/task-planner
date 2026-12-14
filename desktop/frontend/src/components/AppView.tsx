import { AlertTriangle, CheckCircle2, HelpCircle, RefreshCw, XCircle } from 'lucide-react'
import { androidHost, hasLifecycle, usePhoneChecks, type LifecycleControl, type PhoneCheck } from '../lifecycle'
import type { FeatureSwitches } from '../features'
import FeaturesSection from './FeaturesSection'

function CheckIcon({ state }: { state: PhoneCheck['state'] }) {
  if (state === 'ok') return <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" />
  if (state === 'missing') return <XCircle size={18} className="mt-0.5 shrink-0 text-danger" />
  if (state === 'warn') return <AlertTriangle size={18} className="mt-0.5 shrink-0 text-primary-dark" />
  return <HelpCircle size={18} className="mt-0.5 shrink-0 text-muted" />
}

function PhoneChecks() {
  const checks = usePhoneChecks()
  if (!androidHost || checks.length === 0) return null
  const host = androidHost
  return (
    <section data-testid="checks-section" className="card p-4">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Чтобы телефон не выключал приложение</h2>
        <button className="btn-ghost" onClick={() => host.openSync()}>
          <RefreshCw size={16} />
          Синхронизация
        </button>
      </div>
      <div className="divide-y divide-slate-100">
        {checks.map((c) => (
          <div key={c.id} data-testid={`check-${c.id}`} data-state={c.state} className="flex items-center justify-between gap-3 py-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <CheckIcon state={c.state} />
              <div className="min-w-0">
                <div className="text-sm">{c.title}</div>
                <div className={`text-xs ${c.state === 'missing' ? 'text-danger' : 'text-muted'}`}>{c.detail}</div>
              </div>
            </div>
            {c.state !== 'ok' && c.action && (
              <button className="btn-outline shrink-0" onClick={() => host.openCheck(c.id)}>
                {c.action}
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function Lifecycle({ lifecycle }: { lifecycle: LifecycleControl }) {
  const { selfRestore, change, ask, close } = lifecycle
  const closing = androidHost ? 'смахнуть или закрыть приложение' : 'нажать крестик'
  return (
      <section data-testid="app-section" className="card p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            data-testid="no-self-restore"
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            checked={!selfRestore}
            onChange={(e) => change(!e.target.checked)}
          />
          <span>
            <span className="block text-sm">Не самовосстанавливать задачи</span>
            <span className="block text-xs text-muted">
              {selfRestore
                ? `Сейчас приложение работает всегда: если ${closing}, оно останется в фоне, а если его выгрузить, включится само.`
                : `Если ${closing}, появится вопрос. После подтверждения приложение само не вернётся, а данные продолжат собираться.`}
            </span>
          </span>
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button data-testid="app-close" className="btn-outline" onClick={close}>
            Закрыть
          </button>
          <button
            data-testid="app-exit"
            className="btn border border-danger text-danger hover:bg-danger hover:text-white"
            onClick={() => ask('exit')}
          >
            Выключить полностью
          </button>
        </div>
      </section>
  )
}

export default function AppView({ lifecycle, features }: { lifecycle: LifecycleControl; features: FeatureSwitches }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 md:p-6">
      <h1 className="text-xl font-semibold">Приложение</h1>
      <FeaturesSection features={features} />
      <PhoneChecks />
      {hasLifecycle && <Lifecycle lifecycle={lifecycle} />}
    </div>
  )
}
