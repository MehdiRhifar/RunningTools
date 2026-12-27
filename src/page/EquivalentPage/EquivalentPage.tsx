import { useState } from 'react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import { useMilliseconds } from '../../contexts/MillisecondsContext.tsx'
import { equivalentPurdyPoint, purdyPoints } from '../../Utils/PurdyPoints.tsx'
import { totalMillisecondsToTime } from '../../Utils/Utils.tsx'
import { timeToTotalMilliseconds } from '../../interface/Time.tsx'
import {
  clock,
  paceLabel,
  parseDecimal,
  parseTime,
  decimal,
  solve,
  RunProps,
} from '../AllInOnePage/calculator.ts'

const events = [
  [800, '800 m'],
  [1500, '1 500 m'],
  [3000, '3 000 m'],
  [5000, '5 km'],
  [10000, '10 km'],
  [21097.5, 'Semi'],
  [42195, 'Marathon'],
] as const

const validDistance = (m?: number) => m && m >= 40 && m <= 100000

export function EquivalentPage({ run, onChange }: RunProps) {
  const { isMillisecondsMode: precise } = useMilliseconds()
  const { distance, time } = run
  const [custom, setCustom] = useState(() =>
    distance && !events.some(([m]) => m === distance)
      ? decimal(distance, 1)
      : ''
  )
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null)
  const customMetres = parseDecimal(custom)
  const points =
    distance && validDistance(distance) && time && time < 360000
      ? purdyPoints(distance, totalMillisecondsToTime(time * 1000))
      : undefined

  function duration(metres: number) {
    if (metres === distance) return time
    if (points === undefined || !validDistance(metres)) return
    const seconds =
      timeToTotalMilliseconds(equivalentPurdyPoint(points, metres)) / 1000
    return seconds > 0 && seconds < 359999.999 ? seconds : undefined
  }

  function row(metres: number, name: string, customRow = false) {
    const seconds = duration(metres)
    const active =
      distance === metres &&
      !!time &&
      (!customRow || !events.some(([m]) => m === metres))
    const invalid = draft?.id === name && draft.text !== '' && !seconds
    return (
      <tr key={name} className={active ? 'eq-reference' : undefined}>
        <th scope="row">
          {customRow ? (
            <label className="eq-custom">
              <input
                aria-label="Autre distance en mètres"
                placeholder="Autre"
                inputMode="decimal"
                maxLength={8}
                value={custom}
                onChange={(event) => {
                  setCustom(event.target.value)
                  setDraft(null)
                }}
              />
              m
            </label>
          ) : (
            name
          )}
        </th>
        <td>
          <input
            type="text"
            inputMode="decimal"
            aria-label={'Temps sur ' + name}
            maxLength={14}
            placeholder="—"
            disabled={!validDistance(metres)}
            aria-invalid={invalid}
            value={
              draft?.id === name
                ? draft.text
                : seconds
                ? clock(seconds, precise, 'split')
                : ''
            }
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const text = event.target.value
              setDraft({ id: name, text })
              onChange(
                solve('pace', {
                  distance: metres,
                  time: parseTime(text, metres),
                })
              )
            }}
            onBlur={() => {
              if (!invalid) setDraft(null)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
        </td>
        <td>{seconds ? paceLabel((seconds * 1000) / metres, precise) : '—'}</td>
      </tr>
    )
  }

  return (
    <main className="calculator">
      <h1 className="sr-only">Équivalences</h1>
      <p className="eq-help">Saisis un chrono pour estimer les autres.</p>
      <table className="eq-table">
        <thead>
          <tr>
            <th>Distance</th>
            <th>Chrono</th>
            <th>Allure /km</th>
          </tr>
        </thead>
        <tbody>
          {events.map(([m, name]) => row(m, name))}
          {row(customMetres ?? 0, 'distance personnalisée', true)}
        </tbody>
      </table>
      <div className="calc-actions">
        <p role="status">
          {custom && !validDistance(customMetres)
            ? 'Distance de 40 à 100 000 m.'
            : draft?.text && !time
            ? 'Vérifie le chrono, par exemple 2:35.'
            : time && time >= 360000
            ? 'Le chrono doit être inférieur à 100 h.'
            : 'Estimations selon la méthode de Purdy.'}
        </p>
        {(time || custom || draft?.text) && (
          <button
            type="button"
            onClick={() => {
              onChange({})
              setDraft(null)
              setCustom('')
            }}
          >
            Effacer
          </button>
        )}
      </div>
      <details className="eq-method">
        <summary>
          Comment c’est calculé ?
          <ChevronDownIcon />
        </summary>
        <p>
          L’équivalence repose sur les <strong>points Purdy</strong>, établis à
          partir des records du monde de chaque distance.
        </p>
        <p>
          Les autres méthodes, comme le VDOT basé sur la VO2 max, donnent
          souvent des chronos trop ambitieux sur les longues distances, ou
          simplement imprécis. Les points Purdy sont plus équilibrés.
        </p>
        <p>
          Plusieurs articles scientifiques s’en servent comme référence,{' '}
          <a
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4919094/"
            target="_blank"
            rel="noreferrer"
          >
            dont celui-ci
          </a>
          .
        </p>
      </details>
    </main>
  )
}
