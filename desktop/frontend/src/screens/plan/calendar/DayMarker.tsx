import { cn } from '../../../ui'
import type { DayMark } from './marks'

export function DayMarker({ mark }: { mark: DayMark }) {
  return <span aria-hidden className={cn('mt-0.5 h-1.5 w-1.5 rounded-full', mark === 'open' ? 'bg-bright' : mark === 'closed' ? 'bg-muted' : 'bg-transparent')} />
}
