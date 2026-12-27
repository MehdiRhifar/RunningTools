import { Link } from 'react-router-dom'

export default function PageNotFound() {
  return (
    <main className="calculator not-found">
      <h1>404</h1>
      <p>Cette page n’existe pas.</p>
      <Link to="/" className="run-button">
        Retour au calculateur
      </Link>
    </main>
  )
}
