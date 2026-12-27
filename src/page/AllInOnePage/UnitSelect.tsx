import { ChevronDownIcon } from '@heroicons/react/24/outline'

export function UnitSelect({
  label,
  unit,
  units,
  onChange,
}: {
  label: string
  unit: string
  units: string[]
  onChange: (unit: string) => void
}) {
  return (
    <label className="calc-unit">
      <select
        aria-label={label}
        value={unit}
        onChange={(event) => onChange(event.target.value)}
      >
        {units.map((value) => (
          <option value={value} key={value}>
            {value}
          </option>
        ))}
      </select>
      <ChevronDownIcon />
    </label>
  )
}
