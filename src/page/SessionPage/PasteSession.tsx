import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Named, namedLabel, Paces } from '../ProfilePage/paces.ts'
import { namedPaces, readBlocks, Session } from './session.ts'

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
  named: Named[]
}

type PasteProps = {
  session: Session
  onChange: (session: Session) => void
  paces: Paces
  text: string
  onText: (text: string) => void
}

// Fill in the lines from a session written in plain text. The text stays
// there afterwards, to check the lines against it.
export function PasteSession({
  session,
  onChange,
  paces,
  text,
  onText,
}: PasteProps) {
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
      const blocks = readBlocks(answer?.blocks, paces)
      if (!blocks.length) {
        setError('Je n’ai pas trouvé de séance dans ce texte.')
        return
      }
      const note = typeof answer.note === 'string' ? answer.note.trim() : ''
      const after = { step: session.step, blocks }
      const named = namedPaces(answer.blocks, paces)
      setFilled({ before: session, after, note, named })
      onChange(after)
    } catch {
      if (!controller.signal.aborted)
        setError(navigator.onLine ? unavailable : 'Tu es hors connexion.')
    } finally {
      setReading(false)
    }
  }

  const count = filled?.after.blocks.flatMap(({ lines }) => lines).length ?? 0
  const known = filled?.named.filter(({ pace }) => pace) ?? []
  const missing = [...new Set(filled?.named.flatMap((named) => named.missing))]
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
          onText(event.target.value)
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
        {known.length > 0 && (
          <p>D’après tes allures : {known.map(namedLabel).join(', ')}.</p>
        )}
        {missing.length > 0 && (
          <p>
            À remplir dans ton <Link to="/profil">profil</Link>, puis à relire :{' '}
            {missing.join(', ')}.
          </p>
        )}
      </div>
    </form>
  )
}
