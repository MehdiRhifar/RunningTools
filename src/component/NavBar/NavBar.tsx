import { UserCircleIcon } from '@heroicons/react/24/outline'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useMilliseconds } from '../../contexts/MillisecondsContext.tsx'
import './NavBar.css'
import './Toggle.css'

export function NavBar() {
  const { isMillisecondsMode, toggleMillisecondsMode } = useMilliseconds()
  const { pathname } = useLocation()
  // Other pages never show hundredths, so the switch would do nothing there.
  const hasHundredths = pathname === '/' || pathname === '/equivalent'
  // The session sheet is meant for a screenshot: no tabs.
  const isSheet = pathname === '/seance/fiche'

  return (
    <nav className="navbar-container" aria-label="Navigation principale">
      <div className="navbar-header">
        <Link className="navbar-logo" to="/">
          <img src="/logoRunner.svg" alt="" width="31" height="31" />
          RunningTools
        </Link>
        {hasHundredths && (
          <label className="toggle-container">
            <input
              type="checkbox"
              checked={isMillisecondsMode}
              onChange={toggleMillisecondsMode}
              className="toggle-input"
            />
            <span className="toggle-slider"></span>
            Centièmes
          </label>
        )}
        {isSheet ? (
          <Link className="navbar-back" to="/seance" replace>
            Modifier
          </Link>
        ) : (
          <NavLink className="navbar-profile" to="/profil" aria-label="Profil">
            <UserCircleIcon aria-hidden="true" />
          </NavLink>
        )}
      </div>
      {!isSheet && (
        <div className="navbar-primary">
          <NavLink to="/">Calculateur</NavLink>
          <NavLink to="/equivalent">Équivalences</NavLink>
          <NavLink to="/bareme">Barème</NavLink>
          <NavLink to="/seance">Séance</NavLink>
        </div>
      )}
    </nav>
  )
}
