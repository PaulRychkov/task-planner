import type { FeatureSwitches } from '../features'
import type { Feature } from '../wellness'

function Switch({ feature, disabled, onChange }: { feature: Feature; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={`flex items-start gap-3 py-1.5 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        data-testid={`feature-${feature.key}`}
        className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
        checked={feature.on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="block text-sm">{feature.title}</span>
        {feature.about && <span className="block text-xs text-muted">{feature.about}</span>}
      </span>
    </label>
  )
}

export default function FeaturesSection({ features }: { features: FeatureSwitches }) {
  const top = features.list.filter((f) => !f.parent)
  if (top.length === 0) return null
  return (
    <section data-testid="features-section" className="card p-4">
      <h2 className="mb-2 text-sm font-semibold">Разделы</h2>
      <div className="divide-y divide-slate-100">
        {top.map((f) => {
          const parts = features.list.filter((x) => x.parent === f.key)
          return (
            <div key={f.key} className="py-2 first:pt-0 last:pb-0">
              <Switch feature={f} onChange={(on) => features.change(f.key, on)} />
              {parts.length > 0 && (
                <div className="ml-8 grid gap-x-6 sm:grid-cols-2">
                  {parts.map((p) => (
                    <Switch key={p.key} feature={p} disabled={!f.on} onChange={(on) => features.change(p.key, on)} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
