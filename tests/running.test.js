import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
after(() => vite.close())
const { totalMillisecondsToTime } = await vite.ssrLoadModule(
  '/src/Utils/Utils.tsx'
)

const {
  solve,
  atPercent,
  paceLabel,
  clock,
  distanceValue,
  editCalculation,
  editField,
  parseClock,
  parseDecimal,
  parseDistance,
  parseTime,
  passages,
  restoreCalculation,
  defaultPassage,
  defaultStep,
  setPace,
} = await vite.ssrLoadModule('/src/page/AllInOnePage/calculator.ts')
const {
  editBlock,
  editLine,
  emptyLine,
  emptySession,
  lineDistance,
  lineSummary,
  lineTime,
  namedPaces,
  parseRest,
  readBlocks,
  removeLine,
  restoreSession,
  splits,
  timeLabel,
  totals,
} = await vite.ssrLoadModule('/src/page/SessionPage/session.ts')
const { editPace, references, restorePaces, savedPaces } =
  await vite.ssrLoadModule('/src/page/ProfilePage/paces.ts')

const example = solve('pace', { distance: 800, time: 155 })
const empty = { run: {}, target: 'pace' }

test('modifier directement le résultat du 800 m conserve la distance', () => {
  let state = editCalculation(empty, 'distance', '800', 'm')
  state = editCalculation(state, 'time', '235', 'm')
  assert.deepEqual(state, { run: example, target: 'pace' })
  for (const text of ['3', '31', '310']) {
    state = editCalculation(state, 'pace', text, 'm')
    assert.equal(state.run.distance, 800)
    assert.equal(state.target, 'time')
  }
  assert.equal(state.run.time, 152)
  state = editCalculation(state, 'time', '2:35', 'm')
  assert.deepEqual(state, { run: example, target: 'pace' })
  state = editCalculation(state, 'speed', '18', 'm')
  assert.equal(state.run.time, 160)
  assert.equal(state.run.pace, 200)
  assert.equal(state.run.distance, 800)
})

test('passer du 800 m au 400 m reprend l’allure exacte du chrono', () => {
  const start = editCalculation(empty, 'distance', '800', 'm')
  const reference = editCalculation(start, 'time', "2'35", 'm')
  assert.equal(reference.target, 'pace')
  for (const text of ['', '4', '40', '400']) {
    const preview = editCalculation(reference, 'distance', text, 'm')
    assert.equal(preview.target, 'time')
    assert.equal(preview.run.pace, 193.75)
    assert.equal(
      preview.run.time,
      text ? (155 * Number(text)) / 800 : undefined
    )
  }
  const lap = editCalculation(reference, 'distance', '0,4', 'km')
  assert.equal(clock(lap.run.time, true, 'split'), '01:17,50')
  assert.equal(clock(lap.run.time, false, 'split'), '01:18')
  assert.deepEqual(editCalculation(lap, 'distance', '800', 'm').run, example)
})

test('un chrono saisi avant la première distance reste fixe pendant la frappe', () => {
  const start = editCalculation(empty, 'time', '235', 'm')
  for (const text of ['8', '80', '800']) {
    const preview = editCalculation(start, 'distance', text, 'm')
    assert.equal(preview.target, 'pace')
    assert.equal(preview.run.time, 155)
    assert.equal(preview.run.pace, 155000 / Number(text))
  }
})

test('le calculateur accepte les trois paires dans les deux ordres', () => {
  const values = { distance: '10', time: '50:00', pace: '5:00', speed: '12' }
  for (const [result, first, second] of [
    ['pace', 'distance', 'time'],
    ['time', 'distance', 'pace'],
    ['time', 'distance', 'speed'],
    ['distance', 'time', 'pace'],
    ['distance', 'time', 'speed'],
  ]) {
    for (const [a, b] of [
      [first, second],
      [second, first],
    ]) {
      const initial = editCalculation(empty, a, values[a], 'km')
      const state = editCalculation(initial, b, values[b], 'km')
      assert.deepEqual(state, {
        target: result,
        run: { time: 3000, distance: 10000, pace: 300 },
      })
    }
  }
})

test('une distance calculée reste modifiable et peut servir de référence', () => {
  let state = editCalculation(empty, 'time', '4500', 'km')
  state = editCalculation(state, 'pace', '430', 'km')
  assert.equal(state.run.distance, 10000)
  state = editCalculation(state, 'time', '900', 'km')
  assert.equal(state.run.distance, 2000)
  state = editCalculation(state, 'distance', '5', 'km')
  assert.equal(state.run.time, 1350)
  state = editCalculation(state, 'time', '2000', 'km')
  assert.equal(state.run.distance, 5000)
  assert.equal(state.run.pace, 240)
})

test('une saisie incomplète efface le résultat sans perdre la référence', () => {
  let state = { run: example, target: 'pace' }
  for (const text of ['', '0', '3:65', 'incorrect']) {
    state = editCalculation(state, 'pace', text, 'm')
    assert.equal(state.run.distance, 800)
    assert.equal(state.run.pace, undefined)
    assert.equal(state.run.time, undefined)
  }
  state = editCalculation(state, 'pace', '3′13,75″', 'm')
  assert.deepEqual(state.run, example)
  state = editCalculation(state, 'distance', '400', 'm')
  assert.equal(state.run.time, 77.5)
  state = editCalculation(state, 'time', '01:20', 'm')
  state = editCalculation(state, 'distance', '500', 'm')
  assert.equal(state.run.time, 100)
  assert.equal(state.run.pace, 200)
})

test('sans valeurs ni avec une seule entrée, aucun résultat fictif', () => {
  for (const target of ['time', 'pace', 'distance']) {
    assert.equal(solve(target, {})[target], undefined)
    assert.equal(solve(target, { distance: 800 })[target], undefined)
  }
  const first = editField('pace', {}, 'time', '235', 'm')
  assert.equal(first.pace, undefined)
  const run = editField('pace', first, 'distance', '800', 'm')
  assert.equal(run.pace, 193.75)
})

test('une durée est plafonnée juste sous 100 heures', () => {
  const max = { hours: 99, minutes: 59, seconds: 59 }
  assert.deepEqual(totalMillisecondsToTime(359999050), {
    ...max,
    milliseconds: 50,
  })
  assert.deepEqual(totalMillisecondsToTime(360000000), {
    ...max,
    milliseconds: 999,
  })
})

test('une durée invalide vaut zéro', () => {
  const zero = { hours: 0, minutes: 0, seconds: 0, milliseconds: 0 }
  for (const ms of [NaN, Infinity, -1]) {
    assert.deepEqual(totalMillisecondsToTime(ms), zero)
  }
})

test('une saisie progressive conserve le chrono de référence', () => {
  let run = {}
  for (const time of ['4', '45', '450', '4500'])
    run = editField('distance', run, 'time', time, 'km')
  for (const pace of ['4', '43', '430']) {
    run = editField('distance', run, 'pace', pace, 'km')
    assert.equal(run.time, 2700)
  }
  assert.equal(run.distance, 10000)
  assert.equal(run.pace, 270)
})

test('chaque paire de mesures donne le même résultat dans les deux sens', () => {
  const values = { distance: '10', time: '50:00', pace: '5:00', speed: '12' }
  for (const [target, first, second] of [
    ['pace', 'distance', 'time'],
    ['time', 'distance', 'pace'],
    ['time', 'distance', 'speed'],
    ['distance', 'time', 'pace'],
    ['distance', 'time', 'speed'],
  ]) {
    for (const [a, b] of [
      [first, second],
      [second, first],
    ]) {
      const initial = editField(target, {}, a, values[a], 'km')
      assert.deepEqual(editField(target, initial, b, values[b], 'km'), {
        time: 3000,
        distance: 10000,
        pace: 300,
      })
    }
  }
})

test('le résultat est effacé pour toute valeur invalide', () => {
  for (const v of [0, NaN, -10, Infinity, undefined]) {
    const empty = solve('time', { ...example, pace: v })
    assert.equal(empty.distance, 800)
    assert.equal(empty.time, undefined)
    assert.equal(empty.pace, undefined)
  }
})

test('800 m en 2 min 35 s puis changement de distance à la même allure', () => {
  for (const text of ['235', "2'35", '02:35', '2′35″']) {
    const run = editField('pace', { distance: 800 }, 'time', text, 'm')
    assert.equal(run.pace, 193.75)
    assert.equal(paceLabel(run.pace, false), '3′14″')
    assert.equal(paceLabel(run.pace, true), '3′13,75″')
    assert.equal(editField('time', run, 'distance', '400', 'm').time, 77.5)
  }
})

test('95 % de la vitesse sur 10 km et 85 % de la VMA', () => {
  const base = solve('pace', { distance: 10000, time: 2400 })
  assert.equal(paceLabel(atPercent(base.pace, 95), false), '4′13″')
  assert.ok(Math.abs(3600 / atPercent(3600 / 16, 85) - 13.6) < 1e-10)
  assert.equal(atPercent(base.pace, 0), undefined)
})

test('clavier mobile, unités et notation de piste', () => {
  for (const input of ['4:30', '430', '0430', '4\'30"', '4 min 30 s', '270s']) {
    assert.equal(parseClock(input), 270)
  }
  for (const input of ['1:30:00', '1h30', '1 h 30 min', '13000', '90']) {
    assert.equal(parseClock(input), 5400)
  }
  assert.equal(parseClock('1h'), 3600)
  assert.equal(parseClock('4,30', 'pace'), 270)
  assert.equal(parseClock('12,05'), 12.05)
  for (const input of [
    '',
    '0:00',
    '1:60',
    '01:60:00',
    'bogus',
    '-430',
    '1234567',
  ]) {
    assert.equal(parseClock(input), undefined)
  }
  assert.equal(parseDecimal('13,5'), 13.5)
  assert.equal(parseDecimal('13.5'), 13.5)
  assert.equal(parseDecimal('1..5'), undefined)
  assert.equal(
    editField('pace', example, 'distance', '21,0975', 'km').distance,
    21097.5
  )
  assert.equal(editField('time', example, 'distance', '400', 'm').time, 77.5)
})

test('les temps ne sont arrondis que lors de l’affichage', () => {
  assert.equal(clock(3599.999, true), '01:00:00,00')
  assert.equal(clock(299.9, false, 'pace'), '5:00')
  assert.equal(clock(12.05, true, 'split'), '00:12,05')
  assert.equal(clock(360000, false), '100:00:00')
  const result = editField(
    'pace',
    solve('pace', { distance: 10000, time: 2507.25 }),
    'distance',
    '5000',
    'm'
  )
  assert.equal(result.time, 2507.25)
  assert.equal(result.pace, 501.45)
})

test('le passage proposé est intermédiaire et adapté à la distance', () => {
  assert.equal(defaultPassage(800), 400)
  assert.equal(defaultPassage(5000), 2500)
  assert.equal(defaultPassage(10000), 5000)
  assert.equal(defaultPassage(21097.5), 10000)
  assert.equal(defaultPassage(42195), 21097.5)
  for (const distance of [50, 100, 200, 250, 400, 1500, 3000, 20000, 50000]) {
    const marker = defaultPassage(distance)
    assert.ok(marker > 0 && marker < distance)
  }
})

test('passage personnalisé en mètres ou kilomètres à allure constante', () => {
  for (const [m, km] of [
    ['200', '0,2'],
    ['3500', '3,5'],
    ['21097,5', '21,0975'],
  ]) {
    const distance = parseDistance(m, 'm')
    assert.equal(parseDistance(km, 'km'), distance)
    assert.equal(distanceValue(distance, 'km'), km)
    assert.equal(distanceValue(distance, 'm'), m)
  }
  const split = editField('time', example, 'distance', '200', 'm')
  assert.equal(clock(split.time, true, 'split'), '00:38,75')
  assert.equal(example.distance, 800)
  assert.equal(example.time, 155)
  for (const text of ['', '0', '-1', '1,,5'])
    assert.equal(parseDistance(text, 'km'), undefined)
})

test('les passages incluent la ligne d’arrivée et limitent les très longues listes', () => {
  assert.deepEqual(passages(400, defaultStep(400), 10), [100, 200, 300, 400])
  assert.deepEqual(
    passages(21097.5, defaultStep(21097.5), 10),
    [5000, 10000, 15000, 20000, 21097.5]
  )
  assert.equal(passages(42195, 100, 10).length, 10)
  assert.equal(passages(42195, 100, 500).at(-1), 42195)
})

test('jusqu’au 400 m, un ou deux chiffres sont des secondes', () => {
  for (const [text, distance, expected] of [
    ['58', 400, 58],
    ['75', 400, 75],
    ['75,30', 400, 75.3],
    ['12', 100, 12],
    ['12,05', 100, 12.05],
    ['12,', 100, 12],
    ['105', 400, 65],
    ['1:05', 400, 65],
    ['58', 401, 3480],
    ['58', undefined, 3480],
    ['0', 400, undefined],
    ['', 400, undefined],
  ])
    assert.equal(parseTime(text, distance), expected, text + ' ' + distance)

  const start = editCalculation(empty, 'distance', '400', 'm')
  assert.equal(editCalculation(start, 'time', '58', 'm').run.pace, 145)
})

test('une distance calculée ne change pas la lecture du temps', () => {
  let state = editCalculation(empty, 'time', '1:00', 'm')
  state = editCalculation(state, 'pace', '5:00', 'm')
  assert.deepEqual([state.target, state.run.distance], ['distance', 200])
  assert.equal(editCalculation(state, 'time', '58', 'm').run.time, 3480)
})

test('le dernier calcul est retrouvé à l’identique après fermeture', () => {
  const reopen = (state) =>
    restoreCalculation(JSON.parse(JSON.stringify(state)))
  let state = { run: example, target: 'pace' }
  assert.deepEqual(reopen(state), state)
  state = editCalculation(state, 'distance', '400', 'm')
  assert.deepEqual(reopen(state), state)
  state = editCalculation(empty, 'time', '4500', 'km')
  assert.equal(reopen(state).run.time, 2700)
  state = editCalculation(state, 'pace', '430', 'km')
  assert.deepEqual(reopen(state), state)
  assert.equal(state.target, 'distance')
})

test('un calcul effacé reste vide, la première visite montre un exemple', () => {
  const { run } = restoreCalculation(JSON.parse(JSON.stringify(empty)))
  assert.ok(!run.distance && !run.time && !run.pace)

  const first = { distance: 10000, time: 3000, pace: 300 }
  for (const saved of [null, undefined, 5, 'x', [], {}, { run: first }])
    assert.deepEqual(restoreCalculation(saved).run, first)
  assert.deepEqual(restoreCalculation({ run: {}, target: 'x' }).run, first)
})

test('des données enregistrées abîmées ne donnent jamais un faux résultat', () => {
  for (const distance of [null, '800', -800, 0, {}]) {
    const { run } = restoreCalculation({
      run: { distance, time: 155, pace: 1 },
      target: 'pace',
    })
    assert.equal(run.time, 155)
    assert.equal(run.distance, undefined)
    assert.equal(run.pace, undefined)
  }
})

const type = (line, fields) =>
  Object.entries(fields).reduce((l, [id, text]) => editLine(l, id, text), line)
const blank = emptyLine
const marks = (line, step) =>
  splits(line, step).map(({ mark, time }) => mark + ' ' + time)

test('séance : une ligne saisie au pavé numérique donne ses passages', () => {
  const line = type(blank, {
    reps: '3',
    distance: '1000',
    time: '330',
    rest: '130',
    after: '3',
  })
  assert.equal(line.reps, 3)
  assert.equal(line.run.pace, 210)
  assert.deepEqual([line.rest, line.after], [90, 180])
  assert.deepEqual(marks(line, 200), [
    '200 0:42',
    '400 1:24',
    '600 2:06',
    '800 2:48',
  ])
  assert.deepEqual(marks(line, 400), ['200 0:42', '400 1:24', '800 2:48'])
})

test('séance : l’allure saisie donne le temps, et reste si la distance change', () => {
  let line = type(blank, { distance: '400', pace: '310' })
  assert.equal(line.target, 'time')
  assert.equal(lineTime(line), '1:16')
  line = editLine(line, 'distance', '600')
  assert.equal(line.run.pace, 190)
  assert.equal(lineTime(line), '1:54')
})

test('séance : deux chiffres sont des secondes si des minutes seraient absurdes', () => {
  for (const [distance, text, expected] of [
    ['200', '35', 35],
    ['200', '35,5', 35.5],
    ['400', '80', 80],
    ['600', '90', 90],
    ['1000', '3', 180],
    ['3000', '10', 600],
    ['5000', '20', 1200],
    ['600', '1:58', 118],
  ])
    assert.equal(
      type(blank, { distance, time: text }).run.time,
      expected,
      text + ' sur ' + distance
    )
  for (const [text, expected] of [
    ['1', 60],
    ['45', 45],
    ['90', 90],
    ['130', 90],
    ['1:30', 90],
    ['1\'30"', 90],
    ['', undefined],
    ['0', undefined],
    ['abc', undefined],
  ])
    assert.equal(parseRest(text), expected, text)
})

test('séance : une répétition invalide ou vide garde le nombre précédent', () => {
  const line = editLine(blank, 'reps', '6')
  for (const text of ['', '0', 'x', '-2', '100'])
    assert.equal(editLine(line, 'reps', text).reps, 6)
})

test('séance : les dixièmes n’apparaissent que s’ils comptent', () => {
  assert.equal(timeLabel(17.5, true), '0:17,5')
  assert.equal(timeLabel(17.5), '0:18')
  assert.equal(timeLabel(42, true), '0:42')
  assert.equal(timeLabel(59.96, true), '1:00')
  assert.equal(timeLabel(3725.4, true), '1:02:05')
  assert.deepEqual(marks(type(blank, { distance: '200', time: '35' }), 200), [
    '100 0:17,5',
  ])
  assert.equal(
    lineTime(type(blank, { distance: '600', time: '1:58,5' })),
    '1:58,5'
  )
  assert.equal(lineTime(type(blank, { distance: '600', pace: '317' })), '1:58')
})

test('séance : le réglage des passages est respecté sur chaque ligne', () => {
  const at = (distance, step) =>
    splits(type(blank, { distance, pace: '400' }), step).map(({ mark }) => mark)
  for (const distance of [600, 1000, 1500, 3000, 5000])
    for (const step of [100, 200, 400]) {
      const count = Math.ceil(distance / step) - 1
      const expected = Array.from({ length: count }, (_, i) => (i + 1) * step)
      if (step === 400) expected.unshift(200)
      assert.deepEqual(at(String(distance), step), expected)
    }
  assert.deepEqual(at('400', 100), [100, 200, 300])
  assert.deepEqual(at('400', 400), [200])
  assert.deepEqual(at('300', 400), [200])
  assert.deepEqual(at('200', 400), [100])
  assert.deepEqual(at('100', 100), [])
  assert.deepEqual(at('10000', 100), at('10000', 0))
})

test('séance : les passages automatiques s’adaptent à chaque ligne', () => {
  assert.equal(restoreSession(null).step, 0)
  const at = (distance, step = 0) =>
    splits(type(blank, { distance, pace: '400' }), step).map(({ mark }) => mark)
  for (const distance of ['201', '300', '800', '3000', '10000', '42195'])
    for (const step of [100, 200, 400])
      assert.ok(at(distance, step).includes(200), distance + ' ' + step)
  // Only the first half, enough to settle the pace.
  assert.deepEqual(at('150'), [100])
  assert.deepEqual(at('200'), [100])
  assert.deepEqual(at('300'), [100])
  assert.deepEqual(at('400'), [100, 200])
  assert.deepEqual(at('600'), [200])
  assert.deepEqual(at('1000'), [200, 400])
  assert.deepEqual(at('2000'), [200, 400, 800])
  assert.deepEqual(at('3000'), [200, 400, 800, 1200])
  assert.deepEqual(at('5000'), [200, 1000, 2000])
  for (let distance = 110; distance < 50000; distance += 90) {
    const { length } = at(String(distance))
    assert.ok(length > 0 && length <= 15, distance + ' ' + length)
  }
})

test('séance : une ligne se résume au chrono, ou à l’allure si elle est au temps', () => {
  const summary = (fields) => {
    const { title, figure, detail } = lineSummary(type(blank, fields))
    return [title, figure, detail]
  }
  assert.deepEqual(summary({ reps: '3', distance: '1000', time: '330' }), [
    '3 × 1000 m',
    '3:30',
    '3′30″ /km',
  ])
  assert.deepEqual(summary({ distance: '400', pace: '310' }), [
    '400 m',
    '1:16',
    '3′10″ /km',
  ])
  assert.deepEqual(summary({ reps: '6', time: '3:00', pace: '4:36' }), [
    '6 × 3:00',
    '4′36″ /km',
    'env. 650 m',
  ])
  assert.equal(summary({ reps: '2', distance: '300' })[0], '2 × 300 m')
})

test('séance : la durée compte les récups entre répétitions et entre lignes', () => {
  const { blocks } = restoreSession(null)
  assert.deepEqual(totals(blocks), { time: 2089, rest: 945, distance: 5800 })
  const alone = (line) => [{ sets: 1, lines: [line], after: 180 }]
  const single = type(blank, { distance: '400', time: '76' })
  assert.deepEqual(totals(alone(single)), { time: 76, rest: 0, distance: 400 })
  assert.deepEqual(totals(alone(blank)), { time: 0, rest: 0, distance: 0 })
})

test('séance : une série compte autant de fois que demandé', () => {
  const first = type(blank, { distance: '1000', time: '330', after: '1' })
  const second = type(blank, {
    reps: '2',
    distance: '200',
    time: '36',
    rest: '30',
  })
  let block = { sets: 1, lines: [first, second], after: 300 }
  block = editBlock(block, 'sets', '3')
  block = editBlock(block, 'rest', '4')
  assert.deepEqual([block.sets, block.rest], [3, 240])
  for (const text of ['', '0', '1', 'x', '100'])
    assert.equal(editBlock(block, 'sets', text).sets, 3, text)
  // 3 × (210 + 60 + 36 + 30 + 36) and two rests of 240 between the sets.
  const alone = { time: 1596, rest: 750, distance: 4200 }
  assert.deepEqual(totals([block]), alone)
  const next = { sets: 1, lines: [first] }
  assert.deepEqual(totals([block, next]), {
    time: 1596 + 300 + 210,
    rest: 750 + 300,
    distance: 5200,
  })
  assert.deepEqual(removeLine([block, next], 1), [
    { ...block, lines: [first] },
    next,
  ])
  assert.deepEqual(removeLine([block, next], 2), [block])
})

test('séance : retrouvée à l’identique, et sans planter si elle est abîmée', () => {
  const stored = (value) => JSON.parse(JSON.stringify(value))
  const reopen = (value) => restoreSession(stored(value))
  const session = restoreSession(null)
  assert.deepEqual(stored(reopen(session)), stored(session))
  const [{ lines }] = reopen(emptySession).blocks
  assert.equal(lines.length, 1)
  assert.equal(lines[0].run.distance, undefined)
  for (const saved of [5, 'x', [], {}, { lines: [] }, { blocks: 'x' }])
    assert.deepEqual(restoreSession(saved), session)
  const broken = { reps: 'x', run: { distance: '800', time: -1 }, rest: {} }
  for (const saved of [
    { step: 7, lines: [null, 3, broken] },
    { step: 7, blocks: [null, 3, { sets: -1, lines: 'x', rest: {} }] },
    { step: 7, blocks: [{ sets: 2.5, lines: [null, 3, broken] }] },
  ]) {
    const { blocks, step } = restoreSession(saved)
    assert.equal(step, 0)
    for (const { sets, rest, lines } of blocks) {
      assert.deepEqual([sets, rest], [1, undefined])
      for (const { reps, run, rest } of lines) {
        assert.deepEqual([reps, rest], [1, undefined])
        assert.deepEqual(Object.values(run).filter(Boolean), [])
      }
    }
  }
})

test('séance : celle enregistrée avant les séries est conservée', () => {
  const run = { distance: 1000, time: 210, pace: 210 }
  const line = { reps: 3, run, target: 'pace', rest: 90 }
  const { blocks, step } = restoreSession({
    step: 200,
    lines: [{ ...line, after: 180 }, line],
  })
  assert.equal(step, 200)
  assert.deepEqual(
    blocks.map(({ sets, lines, after }) => [sets, lines[0].reps, after]),
    [
      [1, 3, 180],
      [1, 3, undefined],
    ]
  )
  assert.deepEqual(blocks[0].lines[0].run, run)
  assert.equal(blocks[0].lines[0].after, undefined)
  assert.equal(blocks[0].lines[0].rest, 90)
})

const none = { distance: null, time: null, pace: null, rest: null, after: null }
const plain = (line) => ({ sets: 1, lines: [{ ...none, ...line }] })

test('séance : la lecture d’un texte devient des lignes calculées', () => {
  const blocks = readBlocks([
    plain({ reps: 3, distance: 1000, time: '3:30', rest: '1:30' }),
    plain({ reps: 6, distance: 200, time: '35', after: '3:00' }),
    plain({ reps: 10, distance: 400, pace: '18 km/h' }),
    plain({ reps: 3, time: '8:00', pace: '4:00/km' }),
    plain({ reps: 8, distance: 300, after: '3:00' }),
  ])
  const [a, b, c, d, e] = blocks.map(({ lines }) => lines[0])
  assert.equal(a.run.pace, 210)
  assert.equal(a.rest, 90)
  assert.equal(a.target, 'pace')
  assert.equal(b.run.time, 35)
  assert.equal(blocks[1].after, 180)
  assert.equal(c.run.time, 80)
  assert.equal(c.target, 'time')
  assert.equal(d.run.distance, 2000)
  assert.equal(d.target, 'distance')
  assert.deepEqual([e.reps, e.run.distance, e.run.time], [8, 300, undefined])
  assert.equal(blocks[4].after, undefined)
  const reopened = restoreSession({ step: 0, blocks }).blocks
  assert.equal(JSON.stringify(reopened), JSON.stringify(blocks))
  const [sprint] = readBlocks([plain({ reps: 6, distance: 200, pace: '35' })])
  const { time, pace } = sprint.lines[0].run
  assert.deepEqual([time, pace], [35, 175])
})

test('séance : la lecture garde les séries, avec leur récup', () => {
  const lines = [
    { ...none, reps: 1, distance: 1000, time: '3:30', after: '1:00' },
    { ...none, reps: 1, distance: 200, time: '0:36' },
  ]
  const next = plain({ reps: 1, distance: 400 })
  const read = (block) => {
    const [first] = readBlocks([block, next])
    return [first.sets, first.lines.length, first.rest, first.after]
  }
  assert.deepEqual(read({ sets: 3, lines, between: '4:00' }), [3, 2, 240, 240])
  // The model sometimes leaves the rest between sets on the last line.
  const last = [lines[0], { ...lines[1], after: '4:00' }]
  assert.deepEqual(read({ sets: 3, lines: last }), [3, 2, 240, 240])
  assert.deepEqual(
    read({ sets: 3, lines: last, between: '2:00' }),
    [3, 2, 120, 240]
  )
  const [series] = readBlocks([{ sets: 3, lines: last }, next])
  assert.deepEqual(
    series.lines.map(({ after }) => after),
    [60, undefined]
  )
  assert.equal(
    readBlocks([{ sets: 3, lines, between: '4:00' }])[0].after,
    undefined
  )
  // On a single repetition, a rest is the one before the next line.
  const moved = [{ ...lines[0], after: null, rest: '1:00' }, lines[1]]
  const [{ lines: fixed }] = readBlocks([{ sets: 3, lines: moved }])
  assert.deepEqual([fixed[0].rest, fixed[0].after], [undefined, 60])
  // Without repetition, each line stands alone; 10 × (400 m) is a plain line.
  assert.deepEqual(
    readBlocks([{ sets: 1, lines }]).map(({ after }) => after),
    [60, undefined]
  )
  const [short] = readBlocks([
    { sets: 10, lines: [{ ...none, reps: 1, distance: 400 }], between: '1:00' },
  ])
  assert.deepEqual(
    [short.sets, short.lines[0].reps, short.lines[0].rest],
    [1, 10, 60]
  )
})

test('allures : saisies en allure ou en km/h, et retrouvées', () => {
  for (const [text, expected] of [
    ['335', 215],
    ['3:35', 215],
    ["3'35", 215],
    ['4', 240],
    ['18', 200],
    ['16,8', 3600 / 16.8],
    ['16.8', 3600 / 16.8],
    ['', undefined],
    ['0', undefined],
    ['3:75', undefined],
    ['abc', undefined],
    ['99', undefined],
    ['2000', undefined],
  ])
    assert.equal(editPace({ semi: 225 }, 'seuil', text).seuil, expected, text)
  const paces = editPace({ semi: 225 }, 'vma', '19')
  assert.deepEqual(restorePaces(JSON.parse(JSON.stringify(paces))), paces)
  assert.deepEqual(
    savedPaces(paces).map(({ id }) => id),
    ['vma', 'semi']
  )
  for (const saved of [null, 5, 'x', [], { seuil: 'x', semi: -1, autre: 200 }])
    assert.deepEqual(restorePaces(saved), {})
})

test('allures : appliquées à une ligne sans perdre ce qui est saisi', () => {
  const byDistance = setPace(type(blank, { distance: '1000' }), 215)
  assert.deepEqual([byDistance.run.time, byDistance.target], [215, 'time'])
  const byTime = setPace(type(blank, { time: '3:00' }), 200)
  assert.deepEqual([byTime.run.distance, byTime.target], [900, 'distance'])
  // Changing one's mind keeps the time typed in, not the distance worked out.
  assert.equal(setPace(byTime, 240).run.time, 180)
  assert.equal(setPace(byTime, 240).run.distance, 750)
  const both = type(blank, { distance: '1000', time: '3:30' })
  assert.deepEqual(setPace(both, 200).run, {
    distance: 1000,
    time: 200,
    pace: 200,
  })
  assert.equal(setPace(blank, 200).run.pace, 200)
  // The rest of the line stays as it is.
  const line = type(blank, { reps: '5', distance: '400', rest: '1' })
  assert.deepEqual([setPace(line, 200).reps, setPace(line, 200).rest], [5, 60])
  // The calculator finds the time of its distance.
  const race = {
    run: solve('pace', { distance: 10000, time: 3000 }),
    target: 'pace',
  }
  assert.deepEqual(setPace(race, 215), {
    run: { distance: 10000, time: 2150, pace: 215 },
    target: 'time',
  })
})

test('allures : un nom dans le texte prend l’allure enregistrée', () => {
  const paces = { '3000m': 195, '5000m': 203, vma: 190, seuil: 222 }
  const read = (line) => [plain({ zones: [], percent: null, ...line })]
  const pace = (line) =>
    readBlocks(read({ reps: 1, distance: 1000, ...line }), paces)[0].lines[0]
      .run.pace
  assert.equal(pace({ zones: ['seuil'] }), 222)
  assert.equal(pace({ zones: ['Seuil'] }), 222)
  assert.equal(pace({ zones: ['3000m', '5000m'] }), 199)
  assert.equal(pace({ zones: ['vma'], percent: 95 }), 200)
  assert.equal(pace({ zones: [], percent: 95 }), 200)
  // Written figures win, and nothing is guessed from half a range.
  assert.equal(pace({ zones: ['seuil'], pace: '3:20' }), 200)
  assert.equal(pace({ zones: ['seuil'], time: '3:30' }), 210)
  assert.equal(pace({ zones: ['seuil', '10km'] }), undefined)
  for (const zones of [undefined, null, 'seuil', [], [3, null], ['autre']])
    assert.equal(pace({ zones }), undefined)
  const [timed] = readBlocks(
    read({ reps: 1, time: '3:42', zones: ['seuil'] }),
    paces
  )
  assert.equal(timed.lines[0].run.distance, 1000)

  const named = namedPaces(
    [
      ...read({ distance: 1000, zones: ['seuil', '10km'] }),
      ...read({ distance: 400, zones: ['vma'], percent: 95 }),
      ...read({ distance: 200, zones: ['vma'], percent: 95 }),
      ...read({ distance: 1000, time: '3:30', zones: ['semi'] }),
      null,
    ],
    paces
  )
  assert.deepEqual(named, [
    { label: '10 km à Seuil (SV2)', pace: undefined, missing: ['10 km'] },
    { label: '95 % VMA', pace: 200, missing: [] },
  ])
})

test('séance : une ligne au temps arrondit sa distance', () => {
  const timed = (time, pace) => setPace(type(blank, { time }), pace)
  assert.equal(lineDistance(timed('3:00', 276)), '650')
  assert.equal(lineDistance(timed('8:00', 222)), '2160')
  assert.equal(lineDistance(timed('0:30', 190)), '158')
  assert.equal(lineDistance(type(blank, { time: '3:00' })), '')
  // A typed distance is left alone, and so is the exact value behind.
  const typed = type(blank, { distance: '652', time: '3:00' })
  assert.equal(lineDistance(typed), '652')
  assert.equal(
    totals([{ sets: 1, lines: [timed('3:00', 276)] }]).distance,
    180000 / 276
  )
  // No passage at half of a distance nobody chose.
  assert.deepEqual(marks(timed('0:30', 190), 200), [])
  assert.deepEqual(marks(timed('3:00', 200), 200), [
    '200 0:40',
    '400 1:20',
    '600 2:00',
    '800 2:40',
  ])
})

test('séance : une lecture inutilisable ne donne aucune ligne', () => {
  for (const read of [undefined, null, 'x', {}, [], [null, 3, {}]]) {
    assert.deepEqual(readBlocks(read), [])
    assert.deepEqual(readBlocks([{ sets: 2, lines: read }]), [])
  }
  const [{ sets, lines }] = readBlocks([
    {
      sets: 'x',
      lines: [
        { reps: -2, distance: 400, time: '3:75', pace: 'vite', rest: {} },
      ],
    },
  ])
  assert.deepEqual([sets, lines[0].reps], [1, 1])
  assert.equal(lines[0].run.distance, 400)
  assert.equal(lines[0].run.time, undefined)
  assert.equal(lines[0].rest, undefined)
})

test('séance : la fonction ne renvoie que ce que le modèle a lu', async () => {
  const { POST } = await vite.ssrLoadModule('/api/session.ts')
  const { fetch } = globalThis
  const { error } = console
  const calls = []
  let reply
  globalThis.fetch = async (url, { body }) => {
    calls.push(JSON.parse(body))
    if (reply instanceof Error) throw reply
    const { status = 200, ...answer } = reply
    return Response.json(answer, { status })
  }
  console.error = () => {}
  const send = (body) =>
    POST(new Request('http://x/api/session', { method: 'POST', body }))
  const ask = (text) => send(JSON.stringify({ text }))
  const says = (content, finish_reason = 'stop') => ({
    choices: [{ finish_reason, message: { content } }],
  })
  try {
    for (const body of ['', 'x', '{}', '{"text":3}', '{"text":"  "}'])
      assert.equal((await send(body)).status, 400)
    assert.equal((await ask('x'.repeat(1501))).status, 413)
    assert.equal(calls.length, 0)

    const read = { blocks: [], note: 'échauffement 20 min' }
    reply = says(JSON.stringify(read))
    const answer = await ask(' 3x1000 ')
    assert.equal(answer.status, 200)
    assert.deepEqual(await answer.json(), read)
    assert.equal(calls[0].messages[1].content[0].text, '3x1000')
    // The function keeps its own copy of the names the page knows.
    const { blocks } = calls[0].response_format.json_schema.schema.properties
    const { zones } = blocks.items.properties.lines.items.properties
    assert.deepEqual(
      [...zones.items.enum].sort(),
      references.map(({ id }) => id).sort()
    )

    for (const [failure, status] of [
      [says('{"blocks":', 'length'), 503],
      [says(null, 'content_filter'), 503],
      [says('pas du JSON'), 503],
      [{ status: 401, error: { code: 401, message: 'x' } }, 503],
      [{ status: 402, error: { code: 402, message: 'x' } }, 503],
      [{ status: 429, error: { code: 429, message: 'x' } }, 429],
      [{ error: { code: 429, message: 'x' } }, 429],
      [{ error: { code: 502, message: 'x' } }, 503],
      [new TypeError('fetch failed'), 503],
    ]) {
      reply = failure
      assert.equal((await ask('3x1000')).status, status)
    }
  } finally {
    globalThis.fetch = fetch
    console.error = error
  }
})
