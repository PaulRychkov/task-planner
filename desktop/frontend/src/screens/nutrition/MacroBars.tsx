import { num } from '../../wellness'
import type { Nutrients } from '../../wellness'
import { Meter } from '../../components/wellness/blocks'
import { Progress } from '../../ui'
import { fine } from './nutritionText'

export interface MacroLine {
  key: string
  title: string
  unit: string
  value: number
}

const eatenOf = (line: MacroLine): string => num(line.value, fine(line.value))

const targetOf = (line: MacroLine, target: number): string => `${num(target, fine(target))} ${line.unit}`

export function MacroColumns({ lines, targets }: { lines: MacroLine[]; targets: Nutrients }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {lines.map((line) => {
        const target = targets[line.key] ?? 0
        return (
          <div key={line.key} data-testid={`macro-${line.key}`} className="min-w-0">
            <p className="text-caption text-muted">{line.title}</p>
            <p className="mt-0.5 break-words text-secondary tabular-nums">
              <span className="font-semibold text-ink">{eatenOf(line)}</span>
              <span className="text-muted">{target > 0 ? ` из ${targetOf(line, target)}` : ` ${line.unit}`}</span>
            </p>
            <div className="mt-1.5">
              <Progress value={line.value} target={target} thin label={line.title} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function MacroBars({ lines, targets }: { lines: MacroLine[]; targets: Nutrients }) {
  return (
    <div className="space-y-4">
      {lines.map((line) => {
        const target = targets[line.key] ?? 0
        return (
          <Meter
            key={line.key}
            testid={`macro-${line.key}`}
            label={line.title}
            text={target > 0 ? `${eatenOf(line)} из ${targetOf(line, target)}` : `${eatenOf(line)} ${line.unit}`}
            value={line.value}
            target={target}
          />
        )
      })}
    </div>
  )
}
