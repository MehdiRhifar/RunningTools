import { useRef, useState } from 'react'
import { ChevronDownIcon, PencilIcon } from '@heroicons/react/24/outline'
import { useMilliseconds } from '../../contexts/MillisecondsContext.tsx'
import { useSaved } from '../../Utils/useSaved.ts'
import { PaceOptions } from '../ProfilePage/PaceOptions.tsx'
import { Paces, Reference } from '../ProfilePage/paces.ts'
import {
  Calculation,
  clock,
  decimal,
  distanceLabel,
  distanceValue,
  editCalculation,
  Field,
  isSprint,
  paceLabel,
  setPace,
} from './calculator.ts'
import { PassageTable } from './PassageTable.tsx'
import { TrainingTools } from './TrainingTools.tsx'
import { UnitSelect } from './UnitSelect.tsx'
import './calculator.css'

const presets = [5000, 10000, 21097.5, 42195]
const otherDistances = [
  100, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 3000, 15000, 20000,
  30000, 50000, 100000,
]

function presetLabel(m: number) {
  if (m === 21097.5) return 'Semi'
  if (m === 42195) return 'Marathon'
  return distanceLabel(m)
}

const labels = {
  distance: 'Distance',
  time: 'Temps',
  pace: 'Allure',
  speed: 'Vitesse',
}

type CalculatorProps = {
  calculation: Calculation
  onChange: (calculation: Calculation) => void
  paces: Paces
}

export function AllInOnePacePage({
  calculation,
  onChange,
  paces,
}: CalculatorProps) {
  const { isMillisecondsMode: precise } = useMilliseconds()
  const { run, target } = calculation
  const { distance, time, pace } = run
  const [unit, setUnit] = useState<string>()
  const [rateUnit, setRateUnit] = useSaved<string>('rateUnit', (saved) =>
    saved === 'km/h' ? saved : 'min/km'
  )
  const [draft, setDraft] = useState<{ id: Field; text: string } | null>(null)
  const [focus, setFocus] = useState<Field | null>(null)
  const timeInput = useRef<HTMLInputElement>(null)
  const rateInput = useRef<HTMLInputElement>(null)
  const beforeEdit = useRef(calculation)

  const distanceUnit = unit ?? (distance && distance >= 2000 ? 'km' : 'm')
  const rate = rateUnit === 'km/h' ? 'speed' : 'pace'
  const result = target === 'pace' ? rate : target
  const complete = !!(distance && time && pace)
  const values = {
    distance: distance ? distanceValue(distance, distanceUnit) : '',
    time: time ? clock(time, precise, 'split') : '',
    pace: pace ? paceLabel(pace, precise) : '',
    speed: pace ? decimal(3600 / pace) : '',
  }
  const resultUnit = { distance: distanceUnit, time: '', pace: rateUnit }[
    target
  ]
  const invalid =
    draft?.text &&
    !values[draft.id] &&
    !(focus === draft.id && /^0+[:.,]?0*$/.test(draft.text))
      ? draft.id
      : null

  // Replace the calculation from outside the inputs. A field can keep focus
  // when a button is tapped, so its next keystroke must start from here.
  function replaceCalculation(updated: Calculation) {
    beforeEdit.current = updated
    setDraft(null)
    onChange(updated)
  }

  function clear() {
    replaceCalculation({ run: {}, target: 'pace' })
    setUnit(undefined)
    setRateUnit('min/km')
  }

  function chooseDistance(metres: number) {
    setDraft(null)
    setUnit(metres < 2000 ? 'm' : 'km')
    const updated = editCalculation(
      calculation,
      'distance',
      String(metres),
      'm'
    )
    onChange(updated)
    if (!time && !pace) {
      timeInput.current?.focus()
      timeInput.current?.select()
    }
    beforeEdit.current = updated
  }

  function hint(id: Field) {
    if (id === invalid)
      return id === 'time' || id === 'pace'
        ? 'Format invalide'
        : 'Nombre positif requis'
    if (
      id === 'distance' &&
      focus === id &&
      pace &&
      (!draft || target === 'time')
    )
      return rate === 'pace' ? 'Allure conservée' : 'Vitesse conservée'
    if (focus === id && (id === 'time' || id === 'pace')) {
      if (draft?.id === id && values[id]) return values[id]
      if (!values[id]) {
        if (id === 'pace') return '430 → 4′30″'
        if (isSprint(distance)) return '58 → 58 s'
        if (distance && distance <= 1500) return '235 → 2′35″'
        if (distance && distance <= 5000) return '2000 → 20 min'
        if (distance && distance > 15000) return '13000 → 1 h 30'
        return '4500 → 45 min'
      }
    }
    if (pace && id === 'pace') return values.speed + ' km/h'
    if (pace && id === 'speed') return values.pace + ' /km'
  }

  function help() {
    if (complete) return [labels[result], values[result], resultUnit].join(' ')
    if (!distance && time)
      return rate === 'pace'
        ? 'Ajoute ton allure pour calculer la distance.'
        : 'Ajoute ta vitesse pour calculer la distance.'
    if (!distance && pace) return 'Ajoute ton temps pour calculer la distance.'
    return 'Saisis deux valeurs pour calculer la troisième.'
  }

  function field(id: Field) {
    const isClock = id === 'time' || id === 'pace'
    const isResult = complete && id === result
    const value = draft?.id === id ? draft.text : values[id]
    const next =
      id === 'distance' && !time && !pace
        ? timeInput
        : id === 'time' && !distance && !pace
        ? rateInput
        : null
    return (
      <div className={isResult ? 'calc-field calc-computed' : 'calc-field'}>
        <div className="calc-name">
          <label htmlFor={'run-' + id}>
            {labels[id]}
            {isResult && <PencilIcon aria-hidden="true" />}
          </label>
          <span id={'hint-' + id}>{hint(id)}</span>
        </div>
        <input
          ref={id === 'time' ? timeInput : id === rate ? rateInput : undefined}
          id={'run-' + id}
          type="text"
          inputMode="decimal"
          enterKeyHint={next ? 'next' : 'done'}
          autoComplete="off"
          spellCheck={false}
          maxLength={14}
          aria-invalid={invalid === id}
          aria-describedby={'hint-' + id}
          placeholder={isClock ? '0:00' : '0'}
          value={value}
          onChange={(event) => {
            const text = event.target.value
            if (id === 'distance') setUnit(distanceUnit)
            setDraft({ id, text })
            onChange(
              editCalculation(beforeEdit.current, id, text, distanceUnit)
            )
          }}
          onFocus={(event) => {
            beforeEdit.current = calculation
            setFocus(id)
            event.currentTarget.select()
          }}
          onBlur={() => {
            setFocus(null)
            if (!invalid) setDraft(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              onChange(beforeEdit.current)
              setDraft(null)
              event.currentTarget.blur()
            }
            if (event.key === 'Enter') {
              if (next) next.current?.focus()
              else event.currentTarget.blur()
            }
          }}
        />
        {id === 'distance' && (
          <UnitSelect
            label="Unité de distance"
            unit={distanceUnit}
            units={['km', 'm']}
            onChange={(nextUnit) => {
              setDraft(null)
              setUnit(nextUnit)
            }}
          />
        )}
        {id === rate && (
          <UnitSelect
            label="Unité d’allure ou de vitesse"
            unit={rateUnit}
            units={['min/km', 'km/h']}
            onChange={(choice) => {
              const saved = paces[choice as Reference]
              if (saved) return replaceCalculation(setPace(calculation, saved))
              setDraft(null)
              setRateUnit(choice)
            }}
          >
            {Object.values(paces).some(Boolean) && (
              <optgroup label="Mes allures">
                <PaceOptions paces={paces} speed={rate === 'speed'} />
              </optgroup>
            )}
          </UnitSelect>
        )}
      </div>
    )
  }

  return (
    <main className="calculator">
      <h1 className="sr-only">Calculateur de temps, d’allure et de distance</h1>
      <div className="calc-panel">
        {field('distance')}
        <div
          className="calc-presets"
          role="group"
          aria-label="Distances rapides"
        >
          {presets.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={distance === m}
              onClick={() => chooseDistance(m)}
            >
              {presetLabel(m)}
            </button>
          ))}
          <label className="calc-more">
            Autres <ChevronDownIcon />
            <select
              aria-label="Autres distances"
              value=""
              onChange={(event) => chooseDistance(Number(event.target.value))}
            >
              <option value="" disabled>
                Autres distances
              </option>
              {otherDistances.map((m) => (
                <option value={m} key={m}>
                  {presetLabel(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={precise ? 'calc-pair calc-precise' : 'calc-pair'}>
          {field('time')}
          {field(rate)}
        </div>
      </div>
      <div className={complete ? 'sr-only' : 'calc-help'} role="status">
        {help()}
      </div>
      {distance && (
        <PassageTable
          key={distance}
          distance={distance}
          pace={pace}
          precise={precise}
        />
      )}
      {(distance || time || pace || draft) && (
        <TrainingTools
          run={{ distance, pace }}
          precise={precise}
          onApply={(updated) =>
            replaceCalculation({ run: updated, target: 'time' })
          }
        />
      )}
      {(distance || time || pace || draft?.text) && (
        <button className="calc-clear" type="button" onClick={clear}>
          Effacer
        </button>
      )}
    </main>
  )
}
