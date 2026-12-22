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
