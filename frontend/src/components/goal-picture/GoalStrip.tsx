import type { ReactNode } from 'react'

/**
 * The 64:27 strip (16:9 at three quarters of the height) on top of a goal card: the picture cropped at `focus` (0 top … 100 bottom), a vignette that fades
 * its lower third into the card, and the goal's title written over it. `progress` (0–1) draws a thin line on its
 * bottom edge, for covers that stand alone.
 */
export function GoalStrip({ src, focus, children, top, progress }: { src: string | null; focus: number; children?: ReactNode; top?: ReactNode; progress?: number }) {
  return (
    <div className="goal-strip">
      {src ? <img src={src} alt="" style={{ objectPosition: `50% ${focus}%` }} draggable={false} /> : <span className="goal-strip-empty" />}
      <span className="goal-strip-vignette" aria-hidden />
      {top && <div className="goal-strip-top">{top}</div>}
      {children && <div className="goal-strip-title">{children}</div>}
      {progress !== undefined && <span className="goal-strip-progress" aria-hidden style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} />}
    </div>
  )
}
