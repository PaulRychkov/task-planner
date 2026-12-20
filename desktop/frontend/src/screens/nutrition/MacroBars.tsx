import { num } from '../../wellness'
import type { Nutrients } from '../../wellness'
import { Progress } from '../../ui'
import { fine } from './nutritionText'

export interface MacroLine {
  key: string
  title: string
  unit: string
  value: number
}

export function MacroBars({ lines, targets, testid }: { lines: MacroLine[]; targets: Nutrients; testid?: string }) {
  return (
    <div data-testid={testid} className="space-y-3 px-4 md:px-0">
      {lines.map((line) => {
        const target = targets[line.key] ?? 0
        return (
          <div key={line.key} data-testid={`macro-${line.key}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span className="text-body text-ink">{line.title}</span>
              <span className="text-body tabular-nums text-ink2">
                {target > 0 ? `${num(line.value, fine(line.value))} из ${num(target, fine(target))} ${line.unit}` : `${num(line.value, fine(line.value))} ${line.unit}`}
              </span>
            </div>
            <Progress value={line.value} target={target} thin label={line.title} />
          </div>
        )
      })}
    </div>
  )
}
