import { useId } from 'react'

type Palette = { a: string; b: string; ink: string; glow: string }
const BRONZE: Palette = { a: '#c98a5a', b: '#7a4a2a', ink: '#2a1608', glow: '#c98a5a' }
const SILVER: Palette = { a: '#dfe3e8', b: '#8b93a0', ink: '#1c2027', glow: '#cfd6df' }
const GOLD: Palette = { a: '#f6d77a', b: '#b8872a', ink: '#33230a', glow: '#f2c65a' }
const SHADOW: Palette = { a: '#a98bff', b: '#3a2470', ink: '#0e0820', glow: '#8a63ff' }

const paletteOf = (r: number) => (r <= 4 ? BRONZE : r <= 9 ? SILVER : r <= 13 ? GOLD : SHADOW)

/** Vector insignia: a shield whose metal and symbols grow with the rank (chevrons, stars, crown, shadow flames). */
export function RankBadge({ rank, size = 96, glow = false }: { rank: number; size?: number; glow?: boolean }) {
  const r = Math.min(20, Math.max(0, rank))
  const id = useId().replace(/:/g, '')
  const p = paletteOf(r)
  const shadow = r >= 14
  const chevrons = r <= 4 ? r + 1 : 0
  const stars = r >= 5 ? (r <= 9 ? r - 4 : r <= 13 ? r - 9 : Math.min(5, r - 13)) : 0
  const crown = r >= 19
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-hidden style={{ filter: glow ? `drop-shadow(0 0 14px ${p.glow}99)` : undefined }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.a} />
          <stop offset="1" stopColor={p.b} />
        </linearGradient>
      </defs>
      <path d="M50 6 L88 20 V50 C88 72 72 86 50 95 C28 86 12 72 12 50 V20 Z" fill={`url(#g${id})`} stroke={p.a} strokeWidth="2" />
      <path d="M50 14 L80 25 V50 C80 67 68 78 50 86 C32 78 20 67 20 50 V25 Z" fill={p.ink} opacity="0.88" />
      {shadow && <path d="M50 22 C44 34 56 38 50 50 C60 44 62 32 50 22 Z" fill={p.glow} opacity="0.35" />}
      {chevrons > 0 && Array.from({ length: chevrons }, (_, i) => {
        const y = 58 - i * 11 + (chevrons - 1) * 5.5 - 6
        return <path key={i} d={`M30 ${y} L50 ${y - 12} L70 ${y} L70 ${y + 7} L50 ${y - 5} L30 ${y + 7} Z`} fill={p.a} />
      })}
      {stars > 0 && Array.from({ length: stars }, (_, i) => {
        const gap = Math.min(15, 52 / stars)
        const cx = 50 + (i - (stars - 1) / 2) * gap
        return <polygon key={i} transform={`translate(${cx} ${crown ? 62 : 52}) scale(${stars > 3 ? 0.62 : 0.8})`} points="0,-12 3.5,-3.7 12,-3.7 5.2,2 7.4,10.5 0,5.6 -7.4,10.5 -5.2,2 -12,-3.7 -3.5,-3.7" fill={p.a} />
      })}
      {crown && <path d="M32 46 L38 30 L45 40 L50 26 L55 40 L62 30 L68 46 Z" fill={p.a} />}
    </svg>
  )
}

