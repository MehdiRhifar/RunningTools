import { useState } from 'react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import {
  atPercent,
  clock,
  decimal,
  distanceLabel,
  parseDecimal,
  paceLabel,
  Run,
  solve,
} from './calculator.ts'

type ToolsProps = {
  run: Run
  precise: boolean
  onApply: (result: Run) => void
}

export function TrainingTools({
  run: { distance, pace },
  precise,
  onApply,
}: ToolsProps) {
  const [reference, setReference] = useState<number>()
  const [percent, setPercent] = useState('')
  const [open, setOpen] = useState(false)

  // Keep the percentage and reference while a new pace is being typed.
  if (!pace) return null

  const base = reference ?? pace
  const result = solve('time', {
    distance,
    pace: atPercent(base, parseDecimal(percent)),
  })

  return (
    <details
      className="calc-percent"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        % de l’allure de référence
        <ChevronDownIcon />
      </summary>
      <div className="calc-custom">
        <div>
          <input
            aria-label="Pourcentage"
            placeholder="—"
            inputMode="decimal"
            maxLength={6}
            value={percent}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setPercent(event.target.value)}
          />
          <span>%</span>
        </div>
        <span>
          de {decimal(3600 / base)} km/h ({paceLabel(base, precise)}/km)
        </span>
      </div>
      {reference && reference !== pace && (
        <button type="button" onClick={() => setReference(undefined)}>
          Prendre l’allure actuelle
        </button>
      )}
      {result.pace && (
        <>
          <output>
            {paceLabel(result.pace, precise)}/km · {decimal(3600 / result.pace)}{' '}
            km/h
            {distance && result.time
              ? ' · ' +
                clock(result.time, precise, 'split') +
                ' sur ' +
                distanceLabel(distance)
              : ''}
          </output>
          <button
            type="button"
            onClick={() => {
              setReference(base)
              onApply(result)
            }}
          >
            Utiliser cette allure
          </button>
        </>
      )}
    </details>
  )
}
