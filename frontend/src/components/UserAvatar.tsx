import { styled } from 'styled-system/jsx'

/** Photo (or initial) in a circle. `frame` draws a shop frame around it; it takes a little room outside the photo. */
export function UserAvatar({ name, src, size = 40, frame }: { name: string; src: string | null; size?: number; frame?: string | null }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase()
  const face = (
    <styled.span display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" overflow="hidden" borderRadius="pill"
      bg="gray.4" color="gray.12" fontFamily="body" fontWeight="500" style={{ width: size, height: size, boxShadow: frame ? 'none' : '0 0 0 1px var(--colors-hairline-strong)', fontSize: size * 0.4 }}>
      {src ? <img src={src} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
    </styled.span>
  )
  if (!frame) return face
  return (
    <styled.span position="relative" display="inline-flex" flexShrink="0" style={{ width: size, height: size }}>
      {face}
      <AvatarFrame frame={frame} size={size} />
    </styled.span>
  )
}

const METAL: Record<string, [string, string, string]> = {
  FRAME_BRONZE: ['#7a4a22', '#d79a5c', '#5e3517'],
  FRAME_SILVER: ['#8d9298', '#f1f3f5', '#6b7076'],
  FRAME_GOLD: ['#a77b1e', '#f6d77a', '#7d5a10'],
}

/** Original frame drawings on a 100-unit box around a 76-unit photo. */
export function AvatarFrame({ frame, size }: { frame: string; size: number }) {
  const pad = Math.max(3, Math.round(size * 0.12))
  const box = size + pad * 2
  const id = `f${frame}${size}`
  const r = 44 // ring radius in the 100 box (photo radius is 38)
  const common = { position: 'absolute' as const, left: -pad, top: -pad, width: box, height: box, pointerEvents: 'none' as const }
  const metal = METAL[frame]
  return (
    <svg viewBox="0 0 100 100" aria-hidden style={common}>
      {metal && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={metal[1]} /><stop offset=".45" stopColor={metal[0]} /><stop offset=".7" stopColor={metal[1]} /><stop offset="1" stopColor={metal[2]} />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r - 2} fill="none" stroke={`url(#${id})`} strokeWidth="5" />
          <circle cx="50" cy="50" r={r + 0.6} fill="none" stroke={metal[2]} strokeOpacity=".5" strokeWidth=".6" />
        </>
      )}
      {frame === 'FRAME_LAUREL' && <Laurel />}
      {frame === 'FRAME_MEANDER' && (
        <>
          <circle cx="50" cy="50" r="40.5" fill="none" stroke="var(--accent)" strokeWidth="1" />
          <circle cx="50" cy="50" r="47" fill="none" stroke="var(--accent)" strokeWidth="1" />
          {/* key steps: short radial and tangential strokes alternating round the band */}
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2
            const b = a + (Math.PI * 2) / 48
            const p = (rr: number, t: number) => `${50 + rr * Math.cos(t)} ${50 + rr * Math.sin(t)}`
            return <path key={i} d={`M${p(40.5, a)} L${p(45, a)} L${p(45, b)} L${p(42.6, b)}`} fill="none" stroke="var(--accent)" strokeWidth="1" strokeLinejoin="miter" />
          })}
        </>
      )}
      {frame === 'FRAME_BLACK_BELT' && (
        <>
          <circle cx="50" cy="50" r={r - 2} fill="none" stroke="#141414" strokeWidth="6" />
          {/* thin grey edges so the black band still reads on the dark theme */}
          <circle cx="50" cy="50" r={r + 1.2} fill="none" stroke="#7a7a7a" strokeWidth=".7" />
          <circle cx="50" cy="50" r={r - 5.2} fill="none" stroke="#7a7a7a" strokeWidth=".7" />
          <circle cx="50" cy="50" r={r - 2} fill="none" stroke="#3a3a3a" strokeWidth=".6" strokeDasharray="1.5 2.5" />
          {/* red bar where the stripes go */}
          <circle cx="50" cy="50" r={r - 2} fill="none" stroke="#c62828" strokeWidth="6" pathLength="100" strokeDasharray="9 91" strokeDashoffset="-30" />
          <circle cx="50" cy="50" r={r - 2} fill="none" stroke="#f1f1f1" strokeWidth="6" pathLength="100" strokeDasharray=".9 2.1 .9 96.1" strokeDashoffset="-32" />
        </>
      )}
    </svg>
  )
}

/** Two branches of leaves rising from the bottom, open at the top. */
function Laurel() {
  const leaves: { x: number; y: number; rot: number }[] = []
  for (let i = 0; i < 8; i++) {
    const deg = 78 - i * 17 // right branch: from just right of the bottom (90°) up to about -40°
    for (const d of [deg, 180 - deg]) { // and its mirror on the left
      const rad = (d * Math.PI) / 180
      const x = 50 + 44 * Math.cos(rad), y = 50 + 44 * Math.sin(rad)
      // leaves point along the branch, tilted outwards
      leaves.push({ x, y, rot: d + (d < 90 || d > 270 ? -90 + 35 : 90 - 35) })
    }
  }
  return (
    <g fill="#8fae5a" stroke="#5d7a32" strokeWidth=".4">
      <path d="M53.07 93.89 A44 44 0 0 0 81.65 19.44" fill="none" stroke="#5d7a32" strokeWidth=".8" />
      <path d="M46.93 93.89 A44 44 0 0 1 18.35 19.44" fill="none" stroke="#5d7a32" strokeWidth=".8" />
      {leaves.map((l, i) => <ellipse key={i} cx={l.x} cy={l.y} rx="5.2" ry="2.2" transform={`rotate(${l.rot} ${l.x} ${l.y})`} />)}
    </g>
  )
}
