import { useEffect } from 'react'
import { decimal, paceLabel } from '../AllInOnePage/calculator.ts'
import { Splits } from './Splits.tsx'
import {
  Block,
  filledBlocks,
  isTimed,
  Line,
  lineDistance,
  lineTime,
  Session,
  timeLabel,
  totals,
} from './session.ts'
import './session.css'

function title(line: Line, time: string) {
  const { reps, run } = line
  const effort =
    run.distance && !isTimed(line) ? lineDistance(line) + ' m' : time
  return reps > 1 ? reps + ' × ' + effort : effort
}

type LineProps = { line: Line; after?: number; step: number }

function SheetLine({ line, after, step }: LineProps) {
  const { distance, pace } = line.run
  const label = lineTime(line)
  const speed = pace && paceLabel(pace, false) + ' /km'
  // The figure to hold goes in large: the time of a distance, else the pace.
  const timed = isTimed(line)
  const detail = timed ? 'env. ' + lineDistance(line) + ' m' : speed
  const repeated = line.reps > 1
  // After a single repetition, that rest is the only one.
  const pause = repeated ? line.rest : after
  return (
    <div>
      <section className="session-line">
        <header>
          <h2>{title(line, label)}</h2>
          {distance && <strong>{timed ? speed : label}</strong>}
        </header>
        {(pace || pause) && (
          <p>
            <span>{pace && detail}</span>
            {pause && <span>récup {timeLabel(pause, true)}</span>}
          </p>
        )}
        <Splits line={line} step={step} />
      </section>
      {repeated && after && (
        <div className="session-pause">puis récup {timeLabel(after, true)}</div>
      )}
    </div>
  )
}

type BlockProps = { block: Block; after?: number; step: number }

function SheetBlock({ block, after, step }: BlockProps) {
  const { sets, lines, rest } = block
  if (sets === 1) return <SheetLine line={lines[0]} after={after} step={step} />
  return (
    <>
      <div className="session-sets-block">
        <p className="session-sets-head">
          <strong>{sets} séries</strong>
          {rest && <span>récup {timeLabel(rest, true)} entre séries</span>}
        </p>
        {lines.map((line, index) => (
          <SheetLine
            key={index}
            line={line}
            after={index < lines.length - 1 ? line.after : undefined}
            step={step}
          />
        ))}
      </div>
      {after && (
        <div className="session-pause">puis récup {timeLabel(after, true)}</div>
      )}
    </>
  )
}

// The whole session, read-only and compact enough for a screenshot.
export function SheetPage({ session }: { session: Session }) {
  // Braces matter: recent browsers return a promise from scrollTo, which React
  // would take for a cleanup function.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const blocks = filledBlocks(session)
  const { time, rest, distance } = totals(blocks)

  return (
    <main className="calculator session session-sheet">
      <h1 className="sr-only">Fiche de séance</h1>
      {blocks.map((block, index) => (
        <SheetBlock
          key={index}
          block={block}
          after={index < blocks.length - 1 ? block.after : undefined}
          step={session.step}
        />
      ))}
      <p className="session-total">
        {!blocks.length
          ? 'Ta séance est vide.'
          : time > 0 &&
            'Total ' +
              timeLabel(time) +
              (rest ? ' avec les récups' : '') +
              (distance
                ? ', dont ' + decimal(distance / 1000) + ' km à allure'
                : '')}
      </p>
    </main>
  )
}
