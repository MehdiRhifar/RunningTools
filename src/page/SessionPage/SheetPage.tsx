import { useEffect } from 'react'
import { decimal, paceLabel } from '../AllInOnePage/calculator.ts'
import { Splits } from './Splits.tsx'
import {
  isFilled,
  Line,
  lineTime,
  Session,
  timeLabel,
  totals,
} from './session.ts'
import './session.css'

function title({ reps, run }: Line, time: string) {
  const effort = run.distance ? decimal(run.distance, 1) + ' m' : time
  return reps > 1 ? reps + ' × ' + effort : effort
}

// The whole session, read-only and compact enough for a screenshot.
export function SheetPage({ session }: { session: Session }) {
  // Braces matter: recent browsers return a promise from scrollTo, which React
  // would take for a cleanup function.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  const lines = session.lines.filter(isFilled)
  const { time, rest, distance } = totals(lines)

  return (
    <main className="calculator session session-sheet">
      <h1 className="sr-only">Fiche de séance</h1>
      {lines.map((line, index) => {
        const { distance, pace } = line.run
        const label = lineTime(line)
        const repeated = line.reps > 1
        const after = index < lines.length - 1 ? line.after : undefined
        // After a single repetition, that rest is the only one.
        const pause = repeated ? line.rest : after
        return (
          <div key={index}>
            <section className="session-line">
              <header>
                <h2>{title(line, label)}</h2>
                {distance && <strong>{label}</strong>}
              </header>
              {(pace || pause) && (
                <p>
                  <span>{pace && paceLabel(pace, false) + ' /km'}</span>
                  {pause && <span>récup {timeLabel(pause, true)}</span>}
                </p>
              )}
              <Splits line={line} step={session.step} />
            </section>
            {repeated && after && (
              <div className="session-pause">
                puis récup {timeLabel(after, true)}
              </div>
            )}
          </div>
        )
      })}
      <p className="session-total">
        {!lines.length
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
