// Distance in metres, time in seconds and pace in seconds per kilometre.
// Speed is another way of entering a pace, never a fourth independent value.
export type Measure = 'distance' | 'time' | 'pace'
export type Field = Measure | 'speed'
export type Run = Partial<Record<Measure, number>>
export type RunProps = { run: Run; onChange: (run: Run) => void }
export type Calculation = { run: Run; target: Measure }

export function positive(n?: number) {
  return n && n > 0 && Number.isFinite(n) ? n : undefined
}

// Round for display only. All calculations use the exact source values.
export function solve(target: Measure, input: Run): Run {
  const distance = positive(input.distance)
  const time = positive(input.time)
  const pace = positive(input.pace)
  if (target === 'pace')
    return {
      distance,
      time,
      pace: distance && time ? (time * 1000) / distance : undefined,
    }
  if (target === 'time')
    return {
      distance,
      pace,
      time: distance && pace ? (distance * pace) / 1000 : undefined,
    }
  return {
    time,
    pace,
    distance: time && pace ? (time * 1000) / pace : undefined,
  }
}

// Shown on the very first visit, so the page never opens empty.
const example: Calculation = {
  run: solve('pace', { distance: 10000, time: 3000 }),
  target: 'pace',
}

// Bring back the last calculation. A cleared one stays empty.
export function restoreCalculation(saved: unknown): Calculation {
  const { run, target } = (saved ?? {}) as Partial<Calculation>
  if (!run || !target || !['distance', 'time', 'pace'].includes(target))
    return example
  return { run: solve(target, run), target }
}

export function atPercent(pace?: number, percent?: number) {
  return pace && percent && percent > 0 ? (pace * 100) / percent : undefined
}

// Each edit starts from the values present on focus, before any partial
// keystrokes. A new distance uses the exact pace if one was already known.
export function editCalculation(
  { run, target }: Calculation,
  id: Field,
  text: string,
  unit: string
): Calculation {
  const fixedDistance = target !== 'distance' && !!run.distance
  if (id === 'distance') {
    target = run.pace ? 'time' : 'pace'
  } else if (id === 'time') {
    target = fixedDistance || !run.pace ? 'pace' : 'distance'
  } else {
    target = fixedDistance || !run.time ? 'time' : 'distance'
  }
  return { target, run: editField(target, run, id, text, unit) }
}

// Run at a known pace, keeping whichever of the distance or time was typed in.
export function setPace<T extends Calculation>(calculation: T, pace: number) {
  const { run, target } = calculation
  const timed = run.time && (target === 'distance' || !run.distance)
  const computed: Measure = timed ? 'distance' : 'time'
  return {
    ...calculation,
    target: computed,
    run: solve(computed, { ...run, pace }),
  }
}

export function editField(
  target: Measure,
  run: Run,
  id: Field,
  text: string,
  unit: string
) {
  if (id === 'distance')
    return solve(target, { ...run, distance: parseDistance(text, unit) })
  if (id === 'speed') {
    const speed = parseDecimal(text)
    return solve(target, { ...run, pace: speed ? 3600 / speed : undefined })
  }
  if (id === 'pace')
    return solve(target, { ...run, pace: parseClock(text, id) })
  // A computed distance says nothing about the time being typed.
  const distance = target === 'distance' ? undefined : run.distance
  return solve(target, { ...run, time: parseTime(text, distance) })
}

export function parseDistance(text: string, unit: string) {
  const value = parseDecimal(text)
  return value && unit === 'km' ? value * 1000 : value
}

export function distanceValue(metres: number, unit: string) {
  return unit === 'km' ? decimal(metres / 1000, 4) : decimal(metres, 1)
}

export function parseDecimal(input: string) {
  const s = input.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d*\.?\d+$/.test(s) && !/^\d+\.$/.test(s)) return
  const value = Number(s)
  return value > 0 && Number.isFinite(value) ? value : undefined
}

// Accept a numeric keypad (430 → 4:30), a pasted clock, or track notation.
export function parseClock(input: string, field: 'pace' | 'time' = 'time') {
  let s = input.trim().toLowerCase().replace(/\s/g, '').replace(',', '.')
  if (/^\d+(\.\d{1,2})?[s"″”]$/.test(s)) return parseDecimal(s.slice(0, -1))

  s = s.replace(/["”″s]$/, '').replace(/min|['’′]/g, ':')
  if (/^\d+h\d{0,2}$/.test(s)) s += ':00'
  s = s.replace('h:', 'h00:').replace('h', ':').replace(/:$/, ':00')
  if (field === 'pace' && /^\d{1,2}\.\d{2}$/.test(s)) s = s.replace('.', ':')
  if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d{0,2})?$/.test(s)) return

  const [whole, fraction] = s.split('.')
  let parts = whole.split(':')
  if (parts.length === 1) {
    if (whole.length > 6) return
    if (whole.length <= 2 && fraction === undefined) parts.push('00')
    else {
      const digits = whole.padStart(6, '0')
      parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    }
  }
  const [seconds, minutes, hours = 0] = parts.reverse().map(Number)
  if (seconds >= 60 || (parts.length === 3 && minutes >= 60)) return
  const result =
    hours * 3600 + minutes * 60 + seconds + Number('0.' + (fraction ?? ''))
  return result > 0 && Number.isFinite(result) ? result : undefined
}

// Up to one lap of the track, one or two digits are seconds: 58 → 58 s.
export const isSprint = (distance?: number) => !!distance && distance <= 400

export function parseTime(input: string, distance?: number) {
  const seconds = /^\s*\d{1,2}([.,]\d{0,2})?\s*$/.test(input)
  return isSprint(distance) && seconds ? parseDecimal(input) : parseClock(input)
}

export function decimal(value: number, precision = 2) {
  return value.toLocaleString('fr-FR', {
    maximumFractionDigits: precision,
    useGrouping: false,
  })
}

export function clock(
  seconds: number,
  precise: boolean,
  style: 'time' | 'pace' | 'split' = 'time'
) {
  const ticks = Math.round(seconds * (precise ? 100 : 1))
  const total = precise ? Math.floor(ticks / 100) : ticks
  const pad = (n: number) => String(n).padStart(2, '0')
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60)
  const ms = precise ? ',' + pad(ticks % 100) : ''
  const prefix =
    style === 'pace'
      ? String(minutes)
      : (style === 'time' || hours ? pad(hours) + ':' : '') + pad(minutes % 60)
  return prefix + ':' + pad(total % 60) + ms
}

export function distanceLabel(metres: number) {
  const unit = metres >= 1000 ? 'km' : 'm'
  return distanceValue(metres, unit) + ' ' + unit
}

export function defaultStep(distance: number) {
  if (distance <= 400) return 100
  if (distance <= 1000) return 200
  if (distance <= 4000) return 400
  if (distance <= 15000) return 1000
  return 5000
}

// Prefer a familiar course marker close to halfway.
export function defaultPassage(distance: number) {
  if (distance === 42195) return 21097.5
  if (distance === 5000 || distance <= 200) return distance / 2
  const step = defaultStep(distance)
  return Math.round(distance / 2 / step) * step
}

// Generate only the visible page, including a partial final lap exactly once.
export function passages(distance: number, step: number, limit: number) {
  const count = Math.ceil(distance / step)
  return Array.from({ length: Math.min(count, limit) }, (_, index) =>
    index + 1 === count ? distance : (index + 1) * step
  )
}

export function paceLabel(seconds: number, precise: boolean) {
  return clock(seconds, precise, 'pace').replace(':', '′') + '″'
}
