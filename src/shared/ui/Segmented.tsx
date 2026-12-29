import type { IconType } from 'react-icons'

export type SegmentedOption<T extends string> = { value: T; label: string; Icon?: IconType }

type Props<T extends string> = {
  label: string
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T, at: HTMLElement) => void
}

export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(({ value: v, label: text, Icon }) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={(e) => onChange(v, e.currentTarget)}>
          {Icon && <Icon aria-hidden="true" />}
          {text}
        </button>
      ))}
    </div>
  )
}
