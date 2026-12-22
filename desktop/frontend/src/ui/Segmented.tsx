import { cn } from './cn'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  testid?: string
}

interface SegmentedProps<T extends string> {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label: string
  className?: string
}

export function Segmented<T extends string>({ value, options, onChange, label, className }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={cn('no-bar flex w-full gap-1 overflow-x-auto rounded-2xl bg-fill p-1 md:w-fit', className)}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            data-testid={option.testid}
            onClick={() => onChange(option.value)}
            className="flex min-h-11 min-w-max flex-1 shrink-0 items-stretch md:min-h-control-md md:flex-none"
          >
            <span
              className={cn(
                'flex min-h-11 w-full items-center justify-center whitespace-nowrap rounded-xl px-2 py-1 text-center text-body transition-colors md:min-h-8 md:px-4',
                selected ? 'bg-surface font-semibold text-ink shadow-[0_1px_3px_rgba(30,41,59,0.14)]' : 'font-medium text-ink2 hover:bg-hairline',
              )}
            >
              {option.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
