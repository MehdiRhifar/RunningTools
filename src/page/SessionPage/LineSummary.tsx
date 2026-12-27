import { flushSync } from 'react-dom'
import { isTimed, Line, LineField, lineSummary, timeLabel } from './session.ts'

type SummaryProps = { line: Line; number: number; onOpen: () => void }

// A line to read at a glance. A tap opens its fields, on the figure touched.
export function LineSummary({ line, number, onOpen }: SummaryProps) {
  const { title, figure, detail } = lineSummary(line)
  const [effort, result]: LineField[] = isTimed(line)
    ? ['time', 'pace']
    : ['distance', 'time']

  return (
    <button
      type="button"
      className="session-summary"
      onClick={(event) => {
        const touched = (event.target as HTMLElement).dataset.field ?? 'reps'
        const card = event.currentTarget.parentElement
        // Focus within the tap, otherwise phones don't open the keyboard.
        flushSync(onOpen)
        card?.querySelector<HTMLElement>('input.session-' + touched)?.focus()
      }}
    >
      <span className="sr-only">Modifier la ligne {number} : </span>
      <strong data-field={effort}>{title}</strong>{' '}
      <strong data-field={result}>{figure}</strong>{' '}
      <span data-field={isTimed(line) ? 'distance' : 'pace'}>{detail}</span>{' '}
      {line.reps > 1 && line.rest && (
        <span data-field="rest">récup {timeLabel(line.rest, true)}</span>
      )}
    </button>
  )
}
