import { useId } from 'react'
import { BACKGROUND_ICONS } from './backgroundIcons'

/** Where each of the six icons sits in a 300 x 300 tile: x, y, rotation, size. Loose, so the repeat does not read as a grid. */
const SPOTS: [number, number, number, number][] = [
  [18, 22, -12, 46], [150, 8, 9, 38], [236, 92, -6, 42], [72, 128, 14, 50], [196, 196, -14, 40], [16, 232, 7, 40],
]

export function LineArt({ code, tile = 300 }: { code: string; tile?: number }) {
  const id = useId().replace(/:/g, '')
  const icons = BACKGROUND_ICONS[code] ?? BACKGROUND_ICONS.BG_CLASSIC
  const k = tile / 300
  return (
    <svg width="100%" height="100%" aria-hidden focusable="false" style={{ display: 'block' }}>
      <defs>
        <pattern id={`la-${id}`} width={tile} height={tile} patternUnits="userSpaceOnUse">
          {SPOTS.map(([x, y, r, s], i) => {
            const I = icons[i % icons.length]
            return (
              <g key={i} transform={`translate(${x * k} ${y * k}) rotate(${r} ${(s * k) / 2} ${(s * k) / 2})`}>
                <I size={s * k} weight="thin" color="currentColor" />
              </g>
            )
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#la-${id})`} />
    </svg>
  )
}
