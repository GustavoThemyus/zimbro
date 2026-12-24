import { useAuth } from '../../app/AuthContext'
import { Scene } from './backgrounds'

/** The chosen background scene, faint and fixed behind every screen; off when the person turns it off. */
export function AppBackground() {
  const { me } = useAuth()
  const s = me?.settings
  if (!s?.background || !s.backgroundOn) return null
  return <div className="app-bg" aria-hidden><Scene code={s.background} /></div>
}
