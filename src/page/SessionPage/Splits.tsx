import { decimal } from '../AllInOnePage/calculator.ts'
import { Line, splits } from './session.ts'

export function Splits({ line, step }: { line: Line; step: number }) {
  const list = splits(line, step)
  if (!list.length) return null
  // Aligned columns, as many as the longest passage allows.
  const width = Math.max(
    ...list.map(({ mark, time }) => 8 * String(mark).length + 10 * time.length)
  )
  return (
    <ul
      className="session-splits"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(${width + 6}px, 1fr))`,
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
