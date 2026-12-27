import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  ChevronDownIcon,
  PlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { paceLabel, setPace } from '../AllInOnePage/calculator.ts'
import { PaceOptions } from '../ProfilePage/PaceOptions.tsx'
import { Paces, Reference } from '../ProfilePage/paces.ts'
import { LineSummary } from './LineSummary.tsx'
import { PasteSession } from './PasteSession.tsx'
import { SessionField } from './SessionField.tsx'
import { Splits } from './Splits.tsx'
import {
  Block,
  BlockField,
  editBlock,
  editLine,
  emptyLine,
  emptySession,
  isFilled,
  Line,
  LineField,
  lineDistance,
  lineTime,
  removeLine,
  Session,
  steps,
  timeLabel,
} from './session.ts'
import './session.css'

const labels: Record<LineField, string> = {
  reps: 'Répétitions',
  distance: 'Distance en mètres',
  time: 'Temps par répétition',
  pace: 'Allure au kilomètre',
  rest: 'Récupération entre les répétitions',
  after: 'Récupération avant la ligne suivante',
}
const blockLabels: Record<BlockField, string> = {
  sets: 'Nombre de séries',
  rest: 'Récupération entre les séries',
  after: 'Récupération après la série',
}

const restLabel = (seconds?: number) =>
  seconds ? timeLabel(seconds, true) : ''

function lineValue(line: Line, id: LineField) {
  const { pace } = line.run
  if (id === 'reps') return String(line.reps)
  if (id === 'distance') return lineDistance(line)
  if (id === 'time') return lineTime(line)
  if (id === 'pace') return pace ? paceLabel(pace, false) : ''
  return restLabel(line[id])
}

type SessionProps = {
  session: Session
  onChange: (session: Session) => void
  paces: Paces
  // Kept by the app, so the text survives a detour through the paces.
  text: string
  onText: (text: string) => void
}

export function SessionPage({
  session,
  onChange,
  paces,
  text,
  onText,
}: SessionProps) {
  const { blocks, step } = session
  // Start the fields afresh when a line goes away: one may keep the focus, or
  // unfinished text, that belonged to it.
  const [version, setVersion] = useState(0)
  const [clears, setClears] = useState(0)
  // The line being edited: the others are only there to be read.
  const [open, setOpen] = useState<number | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const lines = blocks.flatMap((block) => block.lines)
  const hasPaces = Object.values(paces).some(Boolean)

  // Add something to a block, then go to its last field of that kind.
  function add(index: number, block: Block, field: LineField | BlockField) {
    const updated = [...blocks]
    updated[index] = block
    // Focus within the tap, otherwise phones don't open the keyboard.
    flushSync(() => onChange({ step, blocks: updated }))
    const inputs = list.current?.children[index]?.querySelectorAll('input')
    const input = [...(inputs ?? [])]
      .filter(({ classList }) => classList.contains('session-' + field))
      .pop()
    input?.focus()
    input?.closest('.session-line')?.scrollIntoView({ block: 'nearest' })
  }

  function addLine() {
    const { sets, lines, after } = blocks[blocks.length - 1]
    const { reps, rest } = sets > 1 ? emptyLine : lines[0]
    const line = { ...emptyLine, reps, rest }
    add(blocks.length, { sets: 1, lines: [line], after }, 'reps')
  }

  function addSets() {
    const { sets, lines } = blocks[blocks.length - 1]
    const unused = sets === 1 && !isFilled(lines[0])
    const index = blocks.length - (unused ? 1 : 0)
    add(index, { sets: 2, lines: [emptyLine] }, 'sets')
  }

  function replace(updated: Session) {
    onChange(updated)
    setVersion(version + 1)
    setOpen(null)
  }

  let number = 0
  function renderBlock(block: Block, index: number) {
    const repeated = block.sets > 1
    const change = (updated: Block) =>
      onChange({
        step,
        blocks: blocks.map((b, i) => (i === index ? updated : b)),
      })
    const blockField = (id: BlockField, label = blockLabels[id]) => (
      <SessionField
        id={id}
        label={label}
        value={id === 'sets' ? String(block.sets) : restLabel(block[id])}
        item={block}
        edit={(item, text) => editBlock(item, id, text)}
        onChange={change}
      />
    )

    const rows = block.lines.map((line, place) => {
      const position = number++
      const { distance, time, pace } = line.run
      const solved = !!(distance && time && pace)
      const editing = position === open
      // An unfinished line keeps its fields, to show what is missing.
      const editable = editing || !solved
      const changeLine = (updated: Line) =>
        change({
          ...block,
          lines: block.lines.map((l, i) => (i === place ? updated : l)),
        })
      const field = (id: LineField) => (
        <SessionField
          id={id}
          label={labels[id] + ', ligne ' + (position + 1)}
          value={lineValue(line, id)}
          computed={solved && id === line.target}
          item={line}
          edit={(item, text) => editLine(item, id, text)}
          onChange={changeLine}
        />
      )
      return (
        <div key={place} role="group" aria-label={'Ligne ' + (position + 1)}>
          <div
            className={'session-line' + (editing ? ' session-editing' : '')}
            onFocus={editable ? () => setOpen(position) : undefined}
          >
            {editable ? (
              <>
                <div className="session-effort">
                  {field('reps')}
                  <span>×</span>
                  {field('distance')}
                  <span>m</span>
                  <small>en</small>
                  {field('time')}
                </div>
                <div className="session-detail">
                  {field('pace')}
                  {hasPaces ? (
                    <label className="session-reference">
                      /km
                      <ChevronDownIcon aria-hidden="true" />
                      <select
                        aria-label={'Mes allures, ligne ' + (position + 1)}
                        value=""
                        onChange={(event) => {
                          const pace = paces[event.target.value as Reference]
                          if (pace) changeLine(setPace(line, pace))
                        }}
                      >
                        <option value="" disabled>
                          Mes allures
                        </option>
                        <PaceOptions paces={paces} />
                      </select>
                    </label>
                  ) : (
                    <span>/km</span>
                  )}
                  {line.reps > 1 && (
                    <>
                      <span className="session-end">récup</span>
                      {field('rest')}
                    </>
                  )}
                </div>
              </>
            ) : (
              <LineSummary
                line={line}
                number={position + 1}
                onOpen={() => setOpen(position)}
              />
            )}
            <Splits line={line} step={step} />
            {editable && lines.length > 1 && (
              <button
                type="button"
                className="session-remove"
                aria-label={'Retirer la ligne ' + (position + 1)}
                onClick={() =>
                  replace({ step, blocks: removeLine(blocks, position) })
                }
              >
                <XMarkIcon aria-hidden="true" />
              </button>
            )}
          </div>
          {place < block.lines.length - 1 && (
            <div className="session-pause">puis récup {field('after')}</div>
          )}
        </div>
      )
    })

    return (
      <div key={index}>
        {repeated ? (
          <section className="session-sets-block" aria-label="Série">
            <div className="session-sets-head">
              {blockField('sets')} séries de
            </div>
            {rows}
            <div className="session-sets-foot">
              <button
                type="button"
                className="session-add"
                aria-label="Ajouter une ligne à la série"
                onClick={() => {
                  const { reps, rest } = block.lines[block.lines.length - 1]
                  const line = { ...emptyLine, reps, rest }
                  add(
                    index,
                    { ...block, lines: [...block.lines, line] },
                    'reps'
                  )
                }}
              >
                <PlusIcon aria-hidden="true" />
                Ligne
              </button>
              <span>récup</span>
              {blockField('rest')}
              <span>entre séries</span>
            </div>
          </section>
        ) : (
          rows
        )}
        {index < blocks.length - 1 && (
          <div className="session-pause">
            puis récup{' '}
            {blockField(
              'after',
              repeated ? undefined : labels.after + ', ligne ' + number
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <main
      className="calculator session"
      onClick={({ target }) => {
        // A tap beside the lines closes the open one.
        if (!(target as Element).closest('.session-line, button, input'))
          setOpen(null)
      }}
    >
      <h1 className="sr-only">Séance</h1>
      <PasteSession
        key={'text' + clears}
        session={session}
        onChange={replace}
        paces={paces}
        text={text}
        onText={onText}
      />
      <div ref={list} key={version}>
        {blocks.map(renderBlock)}
      </div>
      <div className="session-actions">
        <button type="button" className="session-add" onClick={addLine}>
          <PlusIcon aria-hidden="true" />
          Ligne
        </button>
        <button type="button" className="session-add" onClick={addSets}>
          <PlusIcon aria-hidden="true" />
          Série
        </button>
      </div>
      <div
        className="session-steps"
        role="group"
        aria-label="Distance entre les passages"
      >
        <span>Passages</span>
        {steps.map((metres) => (
          <button
            key={metres}
            type="button"
            aria-pressed={metres === step}
            onClick={() => onChange({ blocks, step: metres })}
          >
            {metres ? metres + ' m' : 'Auto'}
          </button>
        ))}
      </div>
      {lines.some(isFilled) ? (
        <>
          <Link className="session-open" to="/seance/fiche">
            Voir la fiche
          </Link>
          <button
            type="button"
            className="session-clear"
            onClick={() => {
              replace({ ...emptySession, step })
              setClears(clears + 1)
              onText('')
            }}
          >
            Effacer
          </button>
        </>
      ) : (
        <p className="calc-help">
          Saisis une distance, puis un temps ou une allure.
        </p>
      )}
    </main>
  )
}
