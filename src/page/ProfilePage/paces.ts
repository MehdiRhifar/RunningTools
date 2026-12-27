import {
  atPercent,
  paceLabel,
  parseClock,
  parseDecimal,
} from '../AllInOnePage/calculator.ts'

// The paces a session can name, usually from fastest to slowest. The ids are
// the ones /api/session answers with.
export const references = [
  { id: '800m', label: '800 m' },
  { id: '1500m', label: '1500 m' },
  { id: 'vma', label: 'VMA' },
  { id: '3000m', label: '3000 m' },
  { id: '5000m', label: '5000 m' },
  { id: '10km', label: '10 km' },
  { id: 'seuil', label: 'Seuil (SV2)' },
  { id: 'semi', label: 'Semi' },
  { id: 'marathon', label: 'Marathon' },
  { id: 'sv1', label: 'SV1' },
] as const
export type Reference = (typeof references)[number]['id']

// The runner's own paces, in seconds per kilometre, typed in by hand. They
// stay on the device: /api/session only ever sees the text.
export type Paces = Partial<Record<Reference, number>>

const plausible = (pace?: unknown) =>
  typeof pace === 'number' && pace >= 90 && pace <= 900 ? pace : undefined

export function restorePaces(saved: unknown): Paces {
  const values = (saved ?? {}) as Record<string, unknown>
  return Object.fromEntries(
    references.flatMap(({ id }) => {
      const pace = plausible(values[id])
      return pace ? [[id, pace]] : []
    })
  )
}

// 335 is 3:35, but 16,8 or 17 can only be km/h: 17:00/km is a walk.
export function editPace(paces: Paces, id: Reference, text: string): Paces {
  const speed = /^\s*(\d{2}(?:[.,]\d*)?)\s*$/.exec(text)
  const kmh = speed && parseDecimal(speed[1])
  return {
    ...paces,
    [id]: plausible(kmh ? 3600 / kmh : parseClock(text, 'pace')),
  }
}

export const savedPaces = (paces: Paces) =>
  references.flatMap(({ id, label }) => {
    const pace = paces[id]
    return pace ? [{ id, label, pace }] : []
  })

export type Named = { label: string; pace?: number; missing: string[] }

// What the text calls a line's pace, such as 95 % VMA. A range between two
// paces gives the middle, and nothing is guessed when one of them is unknown.
export function namedPace(
  zones: unknown,
  percent: unknown,
  paces: Paces
): Named | undefined {
  const names = Array.isArray(zones) ? zones.map((z) => String(z)) : []
  // "à 95 %" alone is a share of VMA. Heart rates come without a percentage.
  if (!names.length && percent) names.push('vma')
  const found = references.filter(({ id }) =>
    names.some((name) => name.toLowerCase() === id)
  )
  if (!found.length) return
  const known = savedPaces(
    Object.fromEntries(found.map(({ id }) => [id, paces[id]]))
  )
  const share = typeof percent === 'number' && percent > 0 ? percent : 100
  const middle = known.reduce((sum, { pace }) => sum + pace, 0) / known.length
  return {
    label:
      (share === 100 ? '' : share + ' % ') +
      found.map(({ label }) => label).join(' à '),
    pace: known.length === found.length ? atPercent(middle, share) : undefined,
    missing: found.filter(({ id }) => !paces[id]).map(({ label }) => label),
  }
}

export const namedLabel = ({ label, pace }: Named) =>
  label + (pace ? ' = ' + paceLabel(pace, false) : '')
