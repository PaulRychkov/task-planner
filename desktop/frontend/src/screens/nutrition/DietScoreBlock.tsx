import { Meter } from '../../components/wellness/blocks'
import { keptTogether } from '../../lib/format'
import { Disclosure } from '../../ui'
import type { DietScore } from '../../wellness'

export function DietScoreBlock({ result }: { result: DietScore }) {
  if (result.score === null) {
    if (!result.score_note) return null
    return (
      <p data-testid="score-note" className="mt-3 text-body text-ink2">
        Оценки пока нет: {result.score_note}.
      </p>
    )
  }
  const word = result.score_word ? ` — ${result.score_word}` : ''
  const parts = result.score_parts ?? []
  const rescaled = parts.some((part) => part.max === 0)
  return (
    <div data-testid="diet-score" className="mt-3">
      <Disclosure title={keptTogether(`Оценка рациона ${result.score} из 100${word}`)} testid="diet-score-open">
        <p className="text-secondary text-muted">
          Оценён средний день за период: сколько баллов набрано по каждой части и за что сняты.
          {rescaled && ' Части без данных не учтены, баллы остальных пересчитаны на 100.'}
        </p>
        {parts.map((part) => (
          <Meter
            key={part.key}
            testid={`score-part-${part.key}`}
            label={part.title}
            text={part.max > 0 ? `${part.points} из ${part.max}` : 'не учтено'}
            value={part.points}
            target={part.max}
            note={part.note && keptTogether(part.note)}
          />
        ))}
      </Disclosure>
    </div>
  )
}
