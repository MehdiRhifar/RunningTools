import {
  Calculation,
  clock,
  defaultStep,
  editCalculation,
  isSprint,
  Measure,
  parseClock,
  parseDecimal,
  passages,
  positive,
  solve,
  decimal,
  paceLabel,
} from '../AllInOnePage/calculator.ts'
import { Named, namedPace, Paces } from '../ProfilePage/paces.ts'

// One line of a session: 3 × 1000 m in 3:30, 1:30 rest between repetitions,
// then a longer rest before the next line. Durations are in seconds.
export type Line = Calculation & { reps: number; rest?: number; after?: number }
// A line on its own, or lines run several times over: 2 × (1000 m, 200 m) with
// a rest between the sets. The rest after a block is never on its last line.
export type Block = {
  sets: number
  lines: Line[]
  rest?: number
  after?: number
}
export type Session = { blocks: Block[]; step: number }
export type LineField = 'reps' | 'distance' | 'time' | 'pace' | 'rest' | 'after'
export type BlockField = 'sets' | 'rest' | 'after'

// Distance between passages: 0 adapts it to each line, as in the calculator.
export const steps = [0, 100, 200, 400]
const maxSplits = 50

export const emptyLine: Line = { reps: 1, run: {}, target: 'pace' }
export const emptySession: Session = {
  blocks: [{ sets: 1, lines: [emptyLine] }],
  step: 0,
}

function single(
  reps: number,
  distance: number,
  time: number,
  rest: number
): Block {
  const run = solve('pace', { distance, time })
  return { sets: 1, lines: [{ reps, run, target: 'pace', rest }], after: 180 }
}

// Shown on the very first visit, so the page explains itself.
const example: Session = {
  blocks: [
    single(3, 1000, 210, 90),
    single(4, 400, 76, 60),
    single(6, 200, 35, 45),
  ],
  step: 0,
}

export function restoreSession(saved: unknown): Session {
  const { blocks, lines, step } = (saved ?? {}) as Partial<
    Session & { lines: (Line | null)[] }
  >
  // Sessions saved before sets existed are a plain list of lines.
  const list = Array.isArray(lines)
    ? lines.map((line) => ({
        lines: [{ ...line, after: undefined } as Line],
        after: line?.after,
      }))
    : blocks
  if (!Array.isArray(list) || !list.length) return example
  return {
    step: steps.find((m) => m === step) ?? emptySession.step,
    blocks: list.map(restoreBlock),
  }
}

function restoreBlock(item: Partial<Block> | null): Block {
  const { sets, lines, rest, after } = item ?? {}
  return {
    sets: count(sets),
    lines:
      Array.isArray(lines) && lines.length
        ? lines.map(restoreLine)
        : [emptyLine],
    rest: positive(rest),
    after: positive(after),
  }
}

function restoreLine(item: Partial<Line> | null): Line {
  const { reps, run, target, rest, after } = item ?? {}
  const goal = target === 'time' || target === 'distance' ? target : 'pace'
  return {
    reps: count(reps),
    run: solve(goal, run ?? {}),
    target: goal,
    rest: positive(rest),
    after: positive(after),
  }
}

function count(value: unknown) {
  const whole = Number.isInteger(value) ? (value as number) : 1
  return whole > 0 && whole < 100 ? whole : 1
}

// A duration as the model copied it: 3:30, or a speed such as 18 km/h.
function readDuration(value: unknown) {
  if (typeof value !== 'string') return
  const text = value.trim()
  const speed = /^([\d.,]+)\s*km\/h$/i.exec(text)
  if (speed) {
    const kmh = parseDecimal(speed[1])
    return kmh && 3600 / kmh
  }
  // A bare number would mean minutes to parseClock, but 35 is a 35 s sprint.
  return parseClock(
    /^\d+([.,]\d+)?$/.test(text) ? text + 's' : text.replace(/\/km$/, '')
  )
}

type Read = Partial<Record<string, unknown>> | null

function readRun(read: Read) {
  const { distance, time, pace } = read ?? {}
  return {
    distance: typeof distance === 'number' ? distance : undefined,
    time: readDuration(time),
    pace: readDuration(pace),
  }
}

// A named pace only serves a line whose own figures don't settle it.
function readNamed(read: Read, paces: Paces) {
  const { distance, time, pace } = readRun(read)
  if (pace || (distance && time)) return
  return namedPace(read?.zones, read?.percent, paces)
}

// The model only copies the text, so missing times and paces are worked out
// here, and anything unusable is left empty.
function readLine(read: Read, paces: Paces): Line {
  const { reps, rest, after } = read ?? {}
  const run = readRun(read)
  run.pace ??= readNamed(read, paces)?.pace
  // No one runs a kilometre in 90 s: such a pace is the time of a sprint.
  if (run.distance && !run.time && run.pace && run.pace < 90) {
    run.time = run.pace
    run.pace = undefined
  }
  let target: Measure = 'pace'
  if (run.pace && !run.time) target = 'time'
  if (run.pace && !run.distance) target = 'distance'
  const line = restoreLine({
    reps: count(reps),
    run,
    target,
    rest: readDuration(rest),
    after: readDuration(after),
  })
  // A single repetition can only be followed by a rest, not split by one.
  if (line.reps > 1) return line
  return { ...line, rest: undefined, after: line.after ?? line.rest }
}

function rawLines(read: Read): Read[] {
  return Array.isArray(read?.lines) ? read.lines : []
}

function readBlock(read: Read, paces: Paces): Block[] {
  const lines = rawLines(read)
    .map((line) => readLine(line, paces))
    .filter(isFilled)
  if (!lines.length) return []
  const sets = count(read?.sets)
  const between = readDuration(read?.between)
  if (sets === 1)
    return lines.map(({ after, ...line }) => ({ sets, lines: [line], after }))

  // R3' written once holds between the sets and before what follows them.
  const { after = between, ...last } = lines[lines.length - 1]
  const rest = between ?? after
  // 10 × (400 m) is a plain line of 10 repetitions.
  if (lines.length === 1 && last.reps === 1)
    return [{ sets: 1, lines: [{ ...last, reps: sets, rest }], after }]
  return [{ sets, lines: [...lines.slice(0, -1), last], rest, after }]
}

// Turn what /api/session read into blocks.
export function readBlocks(read: unknown, paces: Paces = {}): Block[] {
  if (!Array.isArray(read)) return []
  const blocks = read.flatMap((block) => readBlock(block, paces))
  // Nothing follows the last block, even when the text ends with R3'.
  return blocks.map((block, index) =>
    index < blocks.length - 1 ? block : { ...block, after: undefined }
  )
}

// The paces the text calls by name, each listed once.
export function namedPaces(read: unknown, paces: Paces): Named[] {
  if (!Array.isArray(read)) return []
  const named = read
    .flatMap(rawLines)
    .flatMap((line) => readNamed(line, paces) ?? [])
  return named.filter(
    ({ label }, index) => named.findIndex((n) => n.label === label) === index
  )
}

// One digit is minutes (3 → 3:00), two digits are seconds (90 → 1:30).
export function parseRest(text: string) {
  return parseClock(/^\s*\d{2}\s*$/.test(text) ? text.trim() + 's' : text)
}

function parseCount(text: string) {
  return /^\s*\d{1,2}\s*$/.test(text) ? Number(text) : 0
}

// A block with a single set is a plain line, so 1 is refused while typing.
export function editBlock(block: Block, id: BlockField, text: string): Block {
  if (id !== 'sets') return { ...block, [id]: parseRest(text) }
  const sets = parseCount(text)
  return sets > 1 ? { ...block, sets } : block
}

// Like the calculator, an edit starts from the line as it was on focus.
export function editLine(line: Line, id: LineField, text: string): Line {
  if (id === 'reps') {
    const reps = parseCount(text)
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

// Run by the clock, such as 6 × 3:00: the distance only follows from the pace.
export const isTimed = ({ run, target }: Line) =>
  target === 'distance' && !!run.time

// Then a rough distance is enough: 652.2 m is 650 m.
export function lineDistance(line: Line) {
  const { distance } = line.run
  if (!distance) return ''
  if (!isTimed(line)) return decimal(distance, 1)
  const nearest = distance < 200 ? 1 : 10
  return decimal(Math.round(distance / nearest) * nearest)
}

// A line in words: 3 × 1000 m, the figure to hold, then what completes it. That
// figure is the time of a distance, or the pace of a line run by the clock.
export function lineSummary(line: Line) {
  const { distance, pace } = line.run
  const time = lineTime(line)
  const speed = pace && paceLabel(pace, false) + ' /km'
  const metres = distance && lineDistance(line) + ' m'
  const timed = isTimed(line)
  const effort = timed || !metres ? time : metres
  return {
    title: line.reps > 1 ? line.reps + ' × ' + effort : effort,
    figure: distance && (timed ? speed : time),
    detail: pace && (timed ? 'env. ' + metres : speed),
  }
}

// Intermediate times, without the finish. An endless list falls back to the
// automatic step. That one stops halfway: by then the pace is settled.
export function splits(line: Line, step: number) {
  const { distance, pace } = line.run
  if (!distance || !pace || distance <= 100) return []
  const chosen = step && distance / step <= maxSplits + 1
  const every = chosen ? step : defaultStep(distance)
  const last = chosen ? distance : Math.max(100, distance / 2)
  const marks = passages(distance, every, maxSplits + 1).filter(
    (mark) => mark < distance && mark <= last
  )
  // Runners check their pace early on, so 200 m is there whatever the step.
  if (distance > 200 && last >= 200 && !marks.includes(200)) marks.unshift(200)
  if (!marks.length && !isTimed(line)) marks.push(distance / 2)
  return marks.map((mark) => ({
    mark,
    time: timeLabel((mark * pace) / 1000, isSprint(distance)),
  }))
}

export function isFilled({ run }: Line) {
  return !!(run.distance || run.time)
}

export function filledBlocks({ blocks }: Session): Block[] {
  return blocks
    .map((block) => ({ ...block, lines: block.lines.filter(isFilled) }))
    .filter(({ lines }) => lines.length)
}

// Take a line out, given its place in the whole session.
export function removeLine(blocks: Block[], index: number): Block[] {
  let place = 0
  return blocks
    .map((block) => ({
      ...block,
      lines: block.lines.filter(() => place++ !== index),
    }))
    .filter(({ lines }) => lines.length)
}

export function totals(blocks: Block[]) {
  let time = 0
  let rest = 0
  let distance = 0
  blocks.forEach(({ sets, lines, ...block }, index) => {
    if (!lines.some(({ run }) => run.time)) return
    lines.forEach(({ reps, run, ...line }, place) => {
      if (!run.time) return
      time += sets * reps * run.time
      distance += sets * reps * (run.distance ?? 0)
      rest += sets * (reps - 1) * (line.rest ?? 0)
      if (place < lines.length - 1) rest += sets * (line.after ?? 0)
    })
    rest += (sets - 1) * (block.rest ?? 0)
    if (index < blocks.length - 1) rest += block.after ?? 0
  })
  return { time: time + rest, rest, distance }
}
