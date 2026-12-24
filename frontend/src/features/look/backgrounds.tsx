import { useId } from 'react'
import { ATLAS_PATH, ATLAS_T, DISC_PATH, DISC_T } from '../../components/icons/classicalArt'
import { BACKGROUND_ICONS } from './backgroundIcons'

/** The two classical figures, from the owner's drawings (64 grid). */
const FIGURES: Record<string, { d: string; t: string }> = {
  BG_ATLAS: { d: ATLAS_PATH, t: ATLAS_T },
  BG_DISCOBOLUS: { d: DISC_PATH, t: DISC_T },
}

/**
 * Glass: one diagonal sheen shared by every line (the same angle everywhere), from nearly solid to almost clear and back,
 * over a soft blurred halo of the same shape.
 */
function Glass({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="currentColor" stopOpacity="1" />
        <stop offset="0.38" stopColor="currentColor" stopOpacity="0.55" />
        <stop offset="0.58" stopColor="currentColor" stopOpacity="0.14" />
        <stop offset="0.8" stopColor="currentColor" stopOpacity="0.5" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0.9" />
      </linearGradient>
      <filter id={`h-${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5" /></filter>
    </>
  )
}

/**
 * Line-art backgrounds: a work area's six icons, or a classical figure, upright and all facing the same way,
 * laid in staggered rows over a tile that repeats. Drawn in currentColor; how strong is up to whoever places it.
 * Items on the tile's edge are drawn on both sides so the seam closes.
 */
export function LineArt({ code, scale = 1 }: { code: string; scale?: number }) {
  const id = useId().replace(/:/g, '')
  const fill = `url(#g-${id})`
  const halo = `url(#h-${id})`
  const fig = FIGURES[code]

  if (fig) {
    const W = 460 * scale, H = 520 * scale, S = 230 * scale
    const spots: [number, number][] = [[W * 0.25 - S / 2, H * 0.03], [W * 0.75 - S / 2, H * 0.53], [W * 0.75 - S / 2 - W, H * 0.53]]
    const one = (x: number, y: number, k: number) => (
      <svg key={k} x={x} y={y} width={S} height={S} viewBox="0 0 64 64" overflow="visible">
        <path d={fig.d} transform={fig.t} fillRule="evenodd" fill="currentColor" opacity="0.35" filter={halo} />
        <path d={fig.d} transform={fig.t} fillRule="evenodd" fill={fill} />
      </svg>
    )
    return (
      <svg width="100%" height="100%" aria-hidden focusable="false" style={{ display: 'block' }}>
        <defs>
          <Glass id={id} />
          <pattern id={`la-${id}`} width={W} height={H} patternUnits="userSpaceOnUse">{spots.map(([x, y], i) => one(x, y, i))}</pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#la-${id})`} />
      </svg>
    )
  }

  const icons = BACKGROUND_ICONS[code] ?? BACKGROUND_ICONS.BG_CLASSIC
  const W = 480 * scale, H = 360 * scale, S = 84 * scale
  // two staggered rows of three; the last one straddles the seam
  const centres: [number, number, number][] = [
    [W / 6, H / 4, 0], [W / 2, H / 4, 1], [(5 * W) / 6, H / 4, 2],
    [W / 3, (3 * H) / 4, 3], [(2 * W) / 3, (3 * H) / 4, 4], [W, (3 * H) / 4, 5], [0, (3 * H) / 4, 5],
  ]
  return (
    <svg width="100%" height="100%" aria-hidden focusable="false" style={{ display: 'block' }}>
      <defs>
        <Glass id={id} />
        <pattern id={`la-${id}`} width={W} height={H} patternUnits="userSpaceOnUse">
          {centres.map(([cx, cy, i], k) => {
            const I = icons[i % icons.length]
            return (
              <g key={k} transform={`translate(${cx - S / 2} ${cy - S / 2})`}>
                <g opacity="0.35" filter={halo}><I size={S} weight="light" color="currentColor" /></g>
                <I size={S} weight="light" color={fill} />
              </g>
            )
          })}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#la-${id})`} />
    </svg>
  )
}
