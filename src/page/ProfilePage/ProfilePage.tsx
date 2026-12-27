import { decimal, paceLabel } from '../AllInOnePage/calculator.ts'
import { SessionField } from '../SessionPage/SessionField.tsx'
import '../SessionPage/session.css'
import { editPace, Paces, references } from './paces.ts'
import './profile.css'

type ProfileProps = { paces: Paces; onChange: (paces: Paces) => void }

// What the runner sets once for the whole site: for now, their own paces.
export function ProfilePage({ paces, onChange }: ProfileProps) {
  return (
    <main className="calculator session profile">
      <h1>Profil</h1>
      <p>
        Tes allures, à retrouver dans le calculateur et les séances. Remplis
        seulement celles que tu utilises, en allure (3’35) ou en km/h (16,8).
        Elles restent sur cet appareil.
      </p>
      <ul>
        {references.map(({ id, label }) => {
          const pace = paces[id]
          return (
            <li key={id}>
              <span>{label}</span>
              <SessionField
                id="pace"
                label={'Allure ' + label}
                value={pace ? paceLabel(pace, false) : ''}
                item={paces}
                edit={(item, text) => editPace(item, id, text)}
                onChange={onChange}
              />
              <span>/km</span>
              <small>{pace && decimal(3600 / pace, 1) + ' km/h'}</small>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
