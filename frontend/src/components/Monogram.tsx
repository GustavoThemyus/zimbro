import { Z_PATH, Z_TRANSFORM, Z_VIEWBOX } from './zGlyph'

/** The Zimbro "Z" monogram, traced from the brand sheet. Takes the current text colour. */
export function Monogram({ size = 28, title }: { size?: number; title?: string }) {
  const [, , w, h] = Z_VIEWBOX.split(' ').map(Number)
  return (
    <svg width={(size * w) / h} height={size} viewBox={Z_VIEWBOX} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} fill="currentColor">
      <g transform={Z_TRANSFORM}><path d={Z_PATH} /></g>
    </svg>
  )
}

/** Z monogram followed by "imbro" in Inter capitals, so the pair reads as the name "Zimbro". */
export function Wordmark({ size = 40 }: { size?: number }) {
  return (
    <span role="img" aria-label="Zimbro" style={{ display: 'inline-flex', alignItems: 'flex-end', gap: size * 0.06, lineHeight: 1 }}>
      <Monogram size={size} />
      <span aria-hidden style={{ fontFamily: 'var(--fonts-body)', fontWeight: 600, fontSize: size * 0.88, letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1, paddingBottom: size * 0.04 }}>imbro</span>
    </span>
  )
}
