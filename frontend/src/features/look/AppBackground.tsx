import { useAuth } from '../../app/AuthContext'
import { LineArt } from './backgrounds'

/** The chosen line-art background, faint and fixed behind every screen; off when the person turns it off. */
export function AppBackground() {
  const { me } = useAuth()
  const s = me?.settings
  if (!s?.background || !s.backgroundOn) return null
  return <div className="app-bg" aria-hidden><LineArt code={s.background} /></div>
}
