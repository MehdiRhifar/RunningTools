import {
  Calculation,
  clock,
  defaultStep,
  editCalculation,
  isSprint,
  parseClock,
  passages,
  positive,
  solve,
} from '../AllInOnePage/calculator.ts'

// One line of a session: 3 × 1000 m in 3:30, 1:30 rest between repetitions,
// then a longer rest before the next line. Durations are in seconds.
export type Line = Calculation & { reps: number; rest?: number; after?: number }
export type Session = { lines: Line[]; step: number }
export type LineField = 'reps' | 'distance' | 'time' | 'pace' | 'rest' | 'after'

// Distance between passages: 0 adapts it to each line, as in the calculator.
export const steps = [0, 100, 200, 400]
const maxSplits = 50

export const emptySession: Session = {
  lines: [{ reps: 1, run: {}, target: 'pace' }],
  step: 0,
}

function line(
  reps: number,
  distance: number,
  time: number,
  rest: number
): Line {
  const run = solve('pace', { distance, time })
  return { reps, run, target: 'pace', rest, after: 180 }
}

// Shown on the very first visit, so the page explains itself.
const example: Session = {
  lines: [line(3, 1000, 210, 90), line(4, 400, 76, 60), line(6, 200, 35, 45)],
  step: 0,
}

export function restoreSession(saved: unknown): Session {
  const { lines, step } = (saved ?? {}) as Partial<Session>
  if (!Array.isArray(lines) || !lines.length) return example
  return {
    step: steps.find((m) => m === step) ?? emptySession.step,
    lines: lines.map((item: Partial<Line> | null) => {
      const { reps = 0, run, target, rest, after } = item ?? {}
      const goal = target === 'time' || target === 'distance' ? target : 'pace'
      return {
        reps: Number.isInteger(reps) && reps > 0 && reps < 100 ? reps : 1,
        run: solve(goal, run ?? {}),
        target: goal,
        rest: positive(rest),
        after: positive(after),
      }
    }),
  }
}

// One digit is minutes (3 → 3:00), two digits are seconds (90 → 1:30).
export function parseRest(text: string) {
  return parseClock(/^\s*\d{2}\s*$/.test(text) ? text.trim() + 's' : text)
}

// Like the calculator, an edit starts from the line as it was on focus.
export function editLine(line: Line, id: LineField, text: string): Line {
  if (id === 'reps') {
    const reps = /^\s*\d{1,2}\s*$/.test(text) ? Number(text) : 0
    return reps ? { ...line, reps } : line
  }
  if (id === 'rest' || id === 'after') return { ...line, [id]: parseRest(text) }

  // 90 on 600 m means 90 s: in minutes it would be slower than 15 min/km.
  const { distance } = line.run
  const digits = /^\s*\d{1,2}\s*$/.test(text)
  if (id === 'time' && digits && distance && Number(text) * 60 > distance * 0.9)
    text = text.trim() + 's'
  return { ...line, ...editCalculation(line, id, text, 'm') }
}

// 3:30, with tenths only when they matter: 0:17,5.
export function timeLabel(seconds: number, tenths = false) {
  const ticks = tenths ? Math.round(seconds * 10) : Math.round(seconds) * 10
  const whole = Math.floor(ticks / 10)
  if (whole >= 3600) return clock(whole, false, 'split').replace(/^0/, '')
  return clock(whole, false, 'pace') + (ticks % 10 ? ',' + (ticks % 10) : '')
}

// A typed time keeps its tenths, a computed one only has them on a sprint.
export function lineTime({ run, target }: Line) {
  if (!run.time) return ''
  return timeLabel(run.time, target !== 'time' || isSprint(run.distance))
}

// Intermediate times, without the finish. An endless list falls back to the
// automatic step.
export function splits({ run }: Line, step: number) {
  const { distance, pace } = run
  if (!distance || !pace || distance <= 100) return []
  const every =
    step && distance / step <= maxSplits + 1 ? step : defaultStep(distance)
  const marks = passages(distance, every, maxSplits + 1).filter(
    (mark) => mark < distance
  )
  // Runners check their pace early on, so 200 m is there whatever the step.
  if (distance > 200 && !marks.includes(200)) marks.unshift(200)
  if (!marks.length) marks.push(distance / 2)
  return marks.map((mark) => ({
    mark,
    time: timeLabel((mark * pace) / 1000, isSprint(distance)),
  }))
}

export function isFilled({ run }: Line) {
  return !!(run.distance || run.time)
}

export function totals(lines: Line[]) {
  let time = 0
  let rest = 0
  let distance = 0
  lines.forEach(({ reps, run, ...line }, index) => {
    if (!run.time) return
    time += reps * run.time
    distance += reps * (run.distance ?? 0)
    rest += (reps - 1) * (line.rest ?? 0)
    if (index < lines.length - 1) rest += line.after ?? 0
  })
  return { time: time + rest, rest, distance }
}
