import { keptTogether } from '../../lib/format'
import type { DoneGroup } from '../../wellness'
import { exerciseLine, UNLISTED } from './sportData'

export const isDescribed = (g: DoneGroup): boolean => g.exercises.length > 0 || !!g.partial || !!g.note

export function PerformedExercises({ groups, weights }: { groups: DoneGroup[]; weights: boolean }) {
  return groups.filter(isDescribed).map((group, position) => (
    <span key={`${group.name}-${position}`} className="mt-2 block">
      {group.exercises.map((exercise, index) => {
        const line = keptTogether(exerciseLine(exercise, weights).replace(/(\d) (?=[^\d·\s])/g, '$1\u00a0'))
        return (
          <span key={`${exercise.name}-${index}`} data-testid="performed-exercise" className="block">
            <span className="block">
              <span className="text-ink2">{exercise.name}</span>
              {line && `: ${line}`}
            </span>
            {exercise.note && <span className="block text-caption">{exercise.note}</span>}
          </span>
        )
      })}
      {group.partial && !group.exercises.some((e) => e.partial) && (
        <span className="block">
          {group.name}: {UNLISTED}
        </span>
      )}
      {group.note && (
        <span className="block text-caption">
          {group.name}: {group.note}
        </span>
      )}
    </span>
  ))
}
