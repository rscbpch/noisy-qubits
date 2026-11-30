// A row of buttons where exactly one is chosen, for switching between modes.
import './Segmented.css'

interface Props<Id extends string> {
  label: string
  options: readonly { id: Id; label: string }[]
  value: Id
  onChange: (id: Id) => void
}

export default function Segmented<Id extends string>({ label, options, value, onChange }: Props<Id>) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" role="radio" aria-checked={option.id === value}
          onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
