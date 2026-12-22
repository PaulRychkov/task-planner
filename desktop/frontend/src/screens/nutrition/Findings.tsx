import { useState } from 'react'
import { splitLabel } from '../../components/wellness/blocks'
import { Button, cn } from '../../ui'
import type { Overview } from '../../wellness'

const SHOWN = 3

const WORDS: Record<string, string> = { low: 'мало', bit_low: 'чуть меньше нормы', high: 'много' }

export function Findings({ findings }: { findings: Overview['findings'] }) {
  const [all, setAll] = useState(false)
  return (
    <div data-testid="findings">
      <ul className="divide-y divide-hairline">
        {findings.map((f, i) => {
          const { label, text } = splitLabel(f.text)
          const word = WORDS[f.status]
          return (
            <li key={f.key} className={cn('flex gap-3 py-3 first:pt-0 last:pb-0', i >= SHOWN && !all && 'hidden')}>
              <span className={cn('mt-2 h-2 w-2 shrink-0 rounded-full', f.status === 'bit_low' ? 'bg-accent' : 'bg-danger')} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-body">
                  <span className="font-semibold">{label || text}</span>
                  {word && <span className="text-secondary text-muted">{word}</span>}
                </p>
                {label && <p className="break-words text-secondary text-ink2">{text}</p>}
              </div>
            </li>
          )
        })}
      </ul>
      {findings.length > SHOWN && (
        <Button variant="text" className="-mx-4 mt-1" aria-expanded={all} data-testid="findings-more" onClick={() => setAll(!all)}>
          {all ? 'Свернуть' : `Показать все (${findings.length})`}
        </Button>
      )}
    </div>
  )
}
