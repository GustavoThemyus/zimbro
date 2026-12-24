import { Leaf, Medal, type Icon } from '@phosphor-icons/react'
import type { CSSProperties, ReactNode } from 'react'
import { useAuth } from '../../app/AuthContext'
import { UserAvatar } from '../../components/UserAvatar'
import { EXTRA_ACCENTS, type ShopItem } from '../../lib/types'
import { LineArt } from './backgrounds'
import { BASE_PALETTE, PALETTES, paletteKey, type PaletteTone } from './palettes'

/** Dark or light, as the page is right now (the settings re-render this when they change). */
function useMode(): 'dark' | 'light' {
  useAuth()
  return document.documentElement.classList.contains('light') ? 'light' : 'dark'
}
const currentAccent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ee6018'

/**
 * A tiny screen of the app drawn with shapes: header, a card with a progress bar, a button. Every shop item is shown
 * applied to it, so the person sees what they are buying: a palette recolours it, an accent tints it, a background
 * sits behind it, a title or a frame appears on the profile, an effect celebrates on it.
 */
function MiniScreen({ tone, accent, back, children, label, lite }: { tone: PaletteTone; accent: string; back?: ReactNode; children?: ReactNode; label: string; lite?: boolean | 'left' }) {
  const vars = { '--m-canvas': tone.canvas, '--m-card': tone.card, '--m-panel': tone.panel, '--m-text': tone.text, '--m-muted': tone.muted, '--m-accent': accent } as CSSProperties
  return (
    <div className="mini" style={vars} role="img" aria-label={label}>
      <div className="mini-glow" />
      {back && <div className="mini-back">{back}</div>}
      {children ?? (
        <div className={lite === 'left' ? 'mini-ui mini-lite mini-left' : lite ? 'mini-ui mini-lite' : 'mini-ui'}>
          <div className="mini-head"><span className="mini-dot" /><span className="mini-line" style={{ width: '42%' }} /></div>
          <div className="mini-card">
            <span className="mini-line" style={{ width: '58%' }} />
            <span className="mini-bar"><i style={{ width: '64%' }} /></span>
          </div>
          {!lite && <div className="mini-row">
            <div className="mini-card mini-small"><span className="mini-line" style={{ width: '70%' }} /></div>
            <span className="mini-btn" />
          </div>}
        </div>
      )}
    </div>
  )
}

/** The person's own look now (their palette, or the app's), so the other items are shown in their context. */
function useHere() {
  const { me } = useAuth()
  const mode = useMode()
  const key = paletteKey(me?.settings.palette)
  return { mode, tone: (key && PALETTES[key] ? PALETTES[key] : BASE_PALETTE)[mode], accent: currentAccent() }
}

export function ItemPreview({ item, name, titleIcon }: { item: ShopItem; name: string; titleIcon?: Icon }) {
  const { me, photoUrl } = useAuth()
  const { mode, tone, accent } = useHere()

  if (item.kind === 'PALETTE') {
    const p = PALETTES[paletteKey(item.code) ?? ''] ?? BASE_PALETTE
    return <MiniScreen tone={p[mode]} accent={accent} label={name} />
  }
  if (item.kind === 'ACCENT') {
    const a = EXTRA_ACCENTS.find((x) => `ACCENT_${x.value.toUpperCase()}` === item.code)
    return <MiniScreen tone={tone} accent={(a && a[mode]) ?? accent} label={name} />
  }
  if (item.kind === 'BACKGROUND') {
    // a classical figure is shown whole, on the right, beside the mini screen; area icons fill the screen behind it
    const figure = item.code === 'BG_ATLAS' || item.code === 'BG_DISCOBOLUS'
    return (
      <MiniScreen lite={figure ? 'left' : true} tone={tone} accent={accent} label={name}
        back={<div style={{ color: accent, opacity: mode === 'light' ? 0.95 : 0.9, position: 'absolute', inset: 0, left: figure ? '44%' : 0, top: figure ? '-3%' : 0 }}>
          <LineArt code={item.code} scale={figure ? 0.46 : 0.4} />
        </div>} />
    )
  }
  if (item.kind === 'FRAME' || item.kind === 'TITLE') {
    const TitleIcon = titleIcon ?? Medal
    return (
      <MiniScreen tone={tone} accent={accent} label={name}>
        <div className="mini-ui mini-profile">
          <UserAvatar name={me?.displayName ?? ''} src={photoUrl} size={item.kind === 'FRAME' ? 46 : 36} frame={item.kind === 'FRAME' ? item.code : null} />
          <div className="mini-who">
            <span className="mini-name">{me?.displayName ?? ''}</span>
            {item.kind === 'TITLE'
              ? <span className="mini-title"><TitleIcon size={13} weight="light" aria-hidden />{name}</span>
              : <span className="mini-line" style={{ width: '60%' }} />}
          </div>
        </div>
      </MiniScreen>
    )
  }
  // effects: a level-up moment with confetti or a rain of laurels
  const laurels = item.code === 'EFFECT_LAURELS'
  return (
    <MiniScreen tone={tone} accent={accent} label={name}>
      <div className="mini-ui mini-fx">
        {Array.from({ length: 14 }, (_, i) => {
          const x = (i * 37) % 100, y = (i * 53) % 70, r = (i * 47) % 180
          return laurels
            ? <Leaf key={i} size={12} weight="fill" className="mini-fx-bit" style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)`, color: accent }} aria-hidden />
            : <i key={i} className="mini-fx-bit mini-confetti" style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)`, background: [accent, tone.text, '#34d683', '#d4a24c'][i % 4] }} />
        })}
        <span className="mini-level">12</span>
      </div>
    </MiniScreen>
  )
}
