import { useState } from 'react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import {
  headerBareme,
  headerIndexSwitchCat,
  performanceDataMen,
} from './ConstantesBaremeAthleMen.tsx'
import { performanceDataWomen } from './ConstantesBaremeAthleWomen.tsx'
import './Bareme.css'

const [eventHeader, ...levels] = headerBareme.map((head) => head.trim())

const normalize = (text: string) => text.replace(/\s/g, '').toLowerCase()

// Marks the first level of each category: national, interregional, etc.
const levelClass = (index: number) =>
  headerIndexSwitchCat.includes(index) ? 'bareme-category' : undefined

export function BaremePage() {
  const [search, setSearch] = useState('')
  const [isMen, setIsMen] = useState(true)
  const [selected, setSelected] = useState<string[]>([])

  const data = isMen ? performanceDataMen : performanceDataWomen
  const events = Object.keys(data)
  // Some events only exist for men or for women.
  const active = selected.filter((event) => event in data)
  const query = normalize(search)
  const rows = events.filter((event) => {
    const matches = normalize(event).includes(query)
    return active.length
      ? active.includes(event) || (query && matches)
      : matches
  })

  function toggle(event: string) {
    setSelected(
      selected.includes(event)
        ? selected.filter((other) => other !== event)
        : [...selected, event]
    )
  }

  return (
    <main className="calculator bareme">
      <h1 className="sr-only">Barème des performances</h1>
      <div className="bareme-tools">
        <div className="bareme-filters">
          <input
            type="search"
            aria-label="Rechercher une épreuve"
            placeholder="Rechercher"
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="bareme-switch" role="group" aria-label="Catégorie">
            <button
              type="button"
              aria-pressed={isMen}
              onClick={() => setIsMen(true)}
            >
              Hommes
            </button>
            <button
              type="button"
              aria-pressed={!isMen}
              onClick={() => setIsMen(false)}
            >
              Femmes
            </button>
          </div>
        </div>
        <details>
          <summary>
            {active.length
              ? `Épreuves choisies (${active.length})`
              : 'Choisir des épreuves'}
            <ChevronDownIcon />
          </summary>
          <div className="bareme-events">
            {events.map((event) => (
              <label key={event}>
                <input
                  type="checkbox"
                  checked={selected.includes(event)}
                  onChange={() => toggle(event)}
                />
                <span>{event}</span>
              </label>
            ))}
          </div>
          {active.length > 0 && (
            <button
              type="button"
              className="bareme-reset"
              onClick={() => setSelected([])}
            >
              Tout afficher
            </button>
          )}
        </details>
      </div>

      {rows.length ? (
        <div
          className="bareme-scroll"
          role="region"
          aria-label="Tableau du barème"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">{eventHeader}</th>
                {levels.map((level, index) => {
                  const [name, points] = level.split(' ')
                  return (
                    <th key={level} scope="col" className={levelClass(index)}>
                      {name} <span>{points}</span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((event) => (
                <tr key={event}>
                  <th scope="row">{event}</th>
                  {data[event].perf.map((performance, index) => (
                    <td key={index} className={levelClass(index)}>
                      {performance}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="calc-help" role="status">
          Aucune épreuve trouvée.
        </p>
      )}
    </main>
  )
}
