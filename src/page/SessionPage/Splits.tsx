import { decimal } from '../AllInOnePage/calculator.ts'
import { Line, splits } from './session.ts'

export function Splits({ line, step }: { line: Line; step: number }) {
  const list = splits(line, step)
  if (!list.length) return null
  // Aligned columns, as many as the longest passage allows, whatever the size.
  const width = Math.max(
    ...list.map(
      ({ mark, time }) => 0.45 * String(mark).length + 0.55 * time.length
    )
  )
  // A few passages get some air, a long list stays compact.
  const column = width + (list.length > 3 ? 0.3 : 1.3) + 'em'
  return (
    <ul
      className="session-splits"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(${column}, 1fr))`,
      }}
      aria-label="Temps de passage"
    >
      {list.map(({ mark, time }) => (
        <li key={mark}>
          <small>{decimal(mark, 1)}</small> {time}
        </li>
      ))}
    </ul>
  )
}
