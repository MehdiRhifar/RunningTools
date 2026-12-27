import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { PlusIcon } from '@heroicons/react/24/outline'
import { decimal, paceLabel } from '../AllInOnePage/calculator.ts'
import { Splits } from './Splits.tsx'
import {
  editLine,
  emptySession,
  isFilled,
  Line,
  LineField,
  lineTime,
  Session,
  steps,
  timeLabel,
} from './session.ts'
import './session.css'

const labels: Record<LineField, string> = {
  reps: 'Répétitions',
  distance: 'Distance en mètres',
  time: 'Temps par répétition',
  pace: 'Allure au kilomètre',
  rest: 'Récupération entre les répétitions',
  after: 'Récupération avant la ligne suivante',
}

function fieldValue(line: Line, id: LineField) {
  const { distance, pace } = line.run
  if (id === 'reps') return String(line.reps)
  if (id === 'distance') return distance ? decimal(distance, 1) : ''
  if (id === 'time') return lineTime(line)
  if (id === 'pace') return pace ? paceLabel(pace, false) : ''
  const seconds = line[id]
  return seconds ? timeLabel(seconds, true) : ''
}

type FieldProps = {
  id: LineField
  line: Line
  number: number
  onChange: (line: Line) => void
}

function SessionField({ id, line, number, onChange }: FieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const beforeEdit = useRef(line)
  const value = fieldValue(line, id)
  const invalid = !!draft && !value && !/^0+[:.,]?0*$/.test(draft)
  const { distance, time, pace } = line.run
  const computed = id === line.target && !!(distance && time && pace)
  const classes = [
    'session-' + id,
    computed && 'session-computed',
    value.length > 6 && 'session-small',
  ]

  return (
    <input
      className={classes.filter(Boolean).join(' ')}
      type="text"
      inputMode={id === 'reps' ? 'numeric' : 'decimal'}
      enterKeyHint="next"
      autoComplete="off"
      spellCheck={false}
      maxLength={id === 'reps' ? 2 : 8}
      aria-label={labels[id] + ', ligne ' + number}
      aria-invalid={invalid}
      placeholder={id === 'distance' ? '0' : '0:00'}
      // Unfinished text gives way once another field provides the value.
      value={draft !== null && (focused || invalid) ? draft : value}
      onFocus={(event) => {
        beforeEdit.current = line
        setFocused(true)
        if (!invalid) setDraft(null)
        event.currentTarget.select()
      }}
      onChange={(event) => {
        setDraft(event.target.value)
        onChange(editLine(beforeEdit.current, id, event.target.value))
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

type SessionProps = {
  session: Session
  onChange: (session: Session) => void
}

export function SessionPage({ session, onChange }: SessionProps) {
  const { lines, step } = session
  const [selected, setSelected] = useState<number | null>(null)
  // Start the fields afresh when a line goes away: one may keep the focus, or
  // unfinished text, that belonged to it.
  const [version, setVersion] = useState(0)
  const list = useRef<HTMLDivElement>(null)

  function add() {
    const { reps, rest, after } = lines[lines.length - 1]
    const line: Line = { ...emptySession.lines[0], reps, rest, after }
    // Focus within the tap, otherwise phones don't open the keyboard.
    flushSync(() => onChange({ step, lines: [...lines, line] }))
    const added = list.current?.lastElementChild
    added?.querySelector('input')?.focus()
    added?.scrollIntoView({ block: 'nearest' })
  }

  function replace(updated: Session) {
    onChange(updated)
    setSelected(null)
    setVersion(version + 1)
  }

  return (
    <main className="calculator session">
      <h1 className="sr-only">Séance</h1>
      <div ref={list} key={version}>
        {lines.map((line, index) => {
          const field = (id: LineField) => (
            <SessionField
              id={id}
              line={line}
              number={index + 1}
              onChange={(updated) =>
                onChange({
                  step,
                  lines: lines.map((l, i) => (i === index ? updated : l)),
                })
              }
            />
          )
          return (
            <div
              key={index}
              role="group"
              aria-label={'Ligne ' + (index + 1)}
              onFocus={() => setSelected(index)}
            >
              <div
                className={
                  selected === index && lines.length > 1
                    ? 'session-line session-selected'
                    : 'session-line'
                }
              >
                <div className="session-effort">
                  {field('reps')}
                  <span>×</span>
                  {field('distance')}
                  <span>m</span>
                  <small>en</small>
                  {field('time')}
                </div>
                <div className="session-detail">
                  {field('pace')}
                  <span>/km</span>
                  {line.reps > 1 && (
                    <>
                      <span>récup</span>
                      {field('rest')}
                    </>
                  )}
                </div>
                <Splits line={line} step={step} />
              </div>
              {index < lines.length - 1 && (
                <div className="session-pause">puis récup {field('after')}</div>
              )}
            </div>
          )
        })}
      </div>
      <div className="session-actions">
        <button type="button" className="session-add" onClick={add}>
          <PlusIcon aria-hidden="true" />
          Ajouter une ligne
        </button>
        {selected !== null && lines.length > 1 && (
          <button
            type="button"
            onClick={() =>
              replace({ step, lines: lines.filter((_, i) => i !== selected) })
            }
          >
            Retirer la ligne {selected + 1}
          </button>
        )}
      </div>
      <div
        className="session-steps"
        role="group"
        aria-label="Distance entre les passages"
      >
        <span>Passages</span>
        {steps.map((metres) => (
          <button
            key={metres}
            type="button"
            aria-pressed={metres === step}
            onClick={() => onChange({ lines, step: metres })}
          >
            {metres ? metres + ' m' : 'Auto'}
          </button>
        ))}
      </div>
      {lines.some(isFilled) ? (
        <>
          <Link className="session-open" to="/seance/fiche">
            Voir la fiche
          </Link>
          <button
            type="button"
            className="session-clear"
            onClick={() => replace({ ...emptySession, step })}
          >
            Effacer
          </button>
        </>
      ) : (
        <p className="calc-help">
          Saisis une distance, puis un temps ou une allure.
        </p>
      )}
    </main>
  )
}
