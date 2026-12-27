import { useEffect, useRef, useState } from 'react'
import { readBlocks, Session } from './session.ts'

const unavailable =
  'La lecture ne marche pas pour l’instant. Remplis les lignes à la main.'
const failures: Record<number, string> = {
  413: 'Ce texte est trop long. Garde seulement la séance.',
  429: 'Trop de demandes. Réessaie dans une minute.',
}

type Filled = {
  before: Session
  after: Session
  note: string
}

type PasteProps = {
  session: Session
  onChange: (session: Session) => void
}

// Fill in the lines from a session written in plain text. The text stays
// there afterwards, to check the lines against it.
export function PasteSession({ session, onChange }: PasteProps) {
  const [text, setText] = useState('')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [filled, setFilled] = useState<Filled | null>(null)
  const request = useRef<AbortController | null>(null)
  // A late answer must not replace the session once the page is left.
  useEffect(() => () => request.current?.abort(), [])

  async function read() {
    const controller = new AbortController()
    request.current = controller
    setReading(true)
    setError('')
    setFilled(null)
    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      })
      if (!response.ok) {
        setError(failures[response.status] ?? unavailable)
        return
      }
      const answer = await response.json()
      const blocks = readBlocks(answer?.blocks)
      if (!blocks.length) {
        setError('Je n’ai pas trouvé de séance dans ce texte.')
        return
      }
      const note = typeof answer.note === 'string' ? answer.note.trim() : ''
      const after = { step: session.step, blocks }
      setFilled({ before: session, after, note })
      onChange(after)
    } catch {
      if (!controller.signal.aborted)
        setError(navigator.onLine ? unavailable : 'Tu es hors connexion.')
    } finally {
      setReading(false)
    }
  }

  const count = filled?.after.blocks.flatMap(({ lines }) => lines).length ?? 0
  return (
    <form
      className="session-paste"
      onSubmit={(event) => {
        event.preventDefault()
        read()
      }}
    >
      <textarea
        aria-label="Séance en texte"
        placeholder="Coller une séance : 3x1000 en 3’30 r1’30…"
        rows={1}
        value={text}
        readOnly={reading}
        onChange={(event) => {
          setText(event.target.value)
          setError('')
        }}
      />
      <div className="session-paste-actions">
        {text.trim() && (
          <button type="submit" disabled={reading}>
            {reading ? 'Lecture…' : 'Remplir les lignes'}
          </button>
        )}
        {/* Only until the lines are edited: undoing would lose those edits. */}
        {filled && session === filled.after && (
          <button
            type="button"
            onClick={() => {
              onChange(filled.before)
              setFilled(null)
            }}
          >
            Annuler
          </button>
        )}
      </div>
      <div role="status">
        {error && <p>{error}</p>}
        {filled && (
          <p>
            {count > 1 ? count + ' lignes remplies' : '1 ligne remplie'},
            vérifie les chiffres.
            {filled.note && <> À noter : {filled.note}</>}
          </p>
        )}
      </div>
    </form>
  )
}
