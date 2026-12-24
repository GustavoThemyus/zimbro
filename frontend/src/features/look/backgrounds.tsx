import type { CSSProperties } from 'react'
import { SCENES, type Piece } from './scenes'

/**
 * A background scene: one to three large drawings (public-domain engravings, or the owner's Atlas and Discobolus),
 * placed where they frame the screen, all upright. Each drawing is a mask filled with a diagonal glass sheen in the
 * current colour (solid, then nearly clear, then solid again) over a soft blurred halo of itself.
 * Sizes are in container units, so the same scene fits the whole app or a shop preview.
 */
export function Scene({ code, small = false }: { code: string; small?: boolean }) {
  const pieces = SCENES[code] ?? SCENES.BG_CLASSIC
  return (
    <div className="scene" aria-hidden>
      {pieces.map((p, i) => <ScenePiece key={i} p={p} small={small} />)}
    </div>
  )
}

function ScenePiece({ p, small }: { p: Piece; small: boolean }) {
  // previews load the small copy of each engraving
  const src = small && p.src.endsWith('.webp') ? p.src.replace(/\.webp$/, '-s.webp') : p.src
  const style = {
    '--x': `${p.x}%`, '--y': `${p.y}%`, '--xm': `${p.xm}%`, '--ym': `${p.ym}%`,
    '--w': p.ratio >= 1 ? p.w : p.w * p.ratio, aspectRatio: String(p.ratio), '--m': `url("${src}")`,
  } as CSSProperties
  return (
    <div className="scene-piece" style={style}>
      <div className="scene-halo"><i /></div>
      <i className="scene-glass" />
    </div>
  )
}
