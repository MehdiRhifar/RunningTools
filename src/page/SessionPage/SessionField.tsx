import { useRef, useState } from 'react'

type FieldProps<T> = {
  id: string
  label: string
  value: string
  computed?: boolean
  item: T
  edit: (item: T, text: string) => T
  onChange: (item: T) => void
}

// One value of a line, a block or the runner's paces, edited as text.
export function SessionField<T>({
  id,
  label,
  value,
  computed,
  item,
  edit,
  onChange,
}: FieldProps<T>) {
  const [draft, setDraft] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const beforeEdit = useRef(item)
  const invalid = !!draft && !value && !/^0+[:.,]?0*$/.test(draft)
  const counts = id === 'reps' || id === 'sets'
  const classes = [
    'session-' + id,
    computed && 'session-computed',
    value.length > 6 && 'session-small',
  ]

  return (
    <input
      className={classes.filter(Boolean).join(' ')}
      type="text"
      inputMode={counts ? 'numeric' : 'decimal'}
      enterKeyHint="next"
      autoComplete="off"
      spellCheck={false}
      maxLength={counts ? 2 : 8}
      aria-label={label}
      aria-invalid={invalid}
      placeholder={id === 'distance' ? '0' : '0:00'}
      // Unfinished text gives way once another field provides the value.
      value={draft !== null && (focused || invalid) ? draft : value}
      onFocus={(event) => {
        beforeEdit.current = item
        setFocused(true)
        if (!invalid) setDraft(null)
        event.currentTarget.select()
      }}
      onChange={(event) => {
        setDraft(event.target.value)
        onChange(edit(beforeEdit.current, event.target.value))
      }}
      onBlur={() => {
        setFocused(false)
        if (!invalid) setDraft(null)
      }}
      onKeyDown={(event) => {
        const input = event.currentTarget
        if (event.key === 'Escape') {
          onChange(beforeEdit.current)
          setDraft(null)
          input.blur()
        }
        if (event.key === 'Enter') {
          const inputs = [
            ...(input.closest('main')?.querySelectorAll('input') ?? []),
          ]
          const next = inputs[inputs.indexOf(input) + 1]
          if (next) next.focus()
          else input.blur()
        }
      }}
    />
  )
}
