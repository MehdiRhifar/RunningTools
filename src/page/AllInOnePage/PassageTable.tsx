import { useState } from 'react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import {
  clock,
  defaultPassage,
  defaultStep,
  distanceLabel,
  distanceValue,
  parseDistance,
  passages,
} from './calculator.ts'
import { UnitSelect } from './UnitSelect.tsx'

export function PassageTable({
  distance,
  pace,
  precise,
}: {
  distance: number
  pace?: number
  precise: boolean
}) {
  const marker = defaultPassage(distance)
  const [unit, setUnit] = useState(marker >= 1000 ? 'km' : 'm')
  const [saved, setSaved] = useState(marker)
  const [draft, setDraft] = useState<string | null>(null)
  const metres = draft === null ? saved : parseDistance(draft, unit)
  const [open, setOpen] = useState(false)
  const [interval, setInterval] = useState(0)
  const [limit, setLimit] = useState(10)

  // Keep the custom marker and interval while a new pace is being typed.
  if (!pace) return null

  const step = interval || defaultStep(distance)
  const points = open ? passages(distance, step, limit) : []
  const toggleLabel = open
    ? 'Masquer le tableau des temps de passage'
    : 'Afficher le tableau des temps de passage'

  function saveDistance() {
    if (metres || draft === '') {
      setSaved(metres ?? marker)
      setDraft(null)
    }
  }

  return (
    <section className="calc-passages" aria-label="Temps de passage">
      <div className="calc-split-row">
        <label htmlFor="split">Passage à</label>
        <div className="calc-split-input">
          <input
            id="split"
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            maxLength={9}
            aria-label="Distance de passage"
            aria-invalid={!!draft && !metres}
            value={draft ?? distanceValue(saved, unit)}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={saveDistance}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setDraft(null)
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
          />
          <UnitSelect
            label="Unité du passage"
            unit={unit}
            units={['km', 'm']}
            onChange={(nextUnit) => {
              saveDistance()
              setUnit(nextUnit)
            }}
          />
        </div>
        <output htmlFor="split">
          {metres ? clock((metres * pace) / 1000, precise, 'split') : '—'}
        </output>
        <button
          type="button"
          className="calc-split-toggle"
          aria-expanded={open}
          aria-controls="passage-list"
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => setOpen(!open)}
        >
          <ChevronDownIcon />
        </button>
      </div>
      <div id="passage-list" hidden={!open}>
        <table>
          <thead>
            <tr>
              <th scope="col">
                <label className="calc-step">
                  Intervalle
                  <select
                    aria-label="Intervalle de passage"
                    value={interval}
                    onChange={(event) => {
                      setInterval(Number(event.target.value))
                      setLimit(10)
                    }}
                  >
                    <option value="0">
                      Auto ({distanceLabel(defaultStep(distance))})
                    </option>
                    {[100, 200, 400, 500, 1000, 2000, 5000, 10000].map((m) => (
                      <option key={m} value={m}>
                        {distanceLabel(m)}
                      </option>
                    ))}
                  </select>
                </label>
              </th>
              <th scope="col">Temps cumulé</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr
                key={point}
                className={point === distance ? 'calc-finish' : undefined}
              >
                <th scope="row">{distanceLabel(point)}</th>
                <td>{clock((point * pace) / 1000, precise, 'split')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {points.length < Math.ceil(distance / step) ? (
          <button
            type="button"
            className="calc-more-rows"
            onClick={() => setLimit(limit + 20)}
          >
            Voir plus de passages
          </button>
        ) : limit > 10 && points.length > 10 ? (
          <button
            type="button"
            className="calc-more-rows"
            onClick={() => setLimit(10)}
          >
            Réduire
          </button>
        ) : null}
      </div>
    </section>
  )
}
