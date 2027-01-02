import type { ReactNode } from 'react'
import { rng, type PatternId } from './cardSeeds'

/**
 * Card artwork drawn in code (SVG on an 856 × 540 card, in the card's own ink). Each style takes a seed from the card's id,
 * so two cards with the same style never look the same: position, rotation and density shift with the seed.
 */
const W = 856
const H = 540

const f = (n: number) => Math.round(n * 10) / 10

function topo(r: () => number, lite: boolean) {
  const out: ReactNode[] = []
  const hills = lite ? 1 : 2
  for (let h = 0; h < hills; h++) {
    const cx = W * (0.2 + r() * 0.7), cy = H * (0.15 + r() * 0.7)
    const ph = r() * Math.PI * 2, lobes = 3 + Math.floor(r() * 3)
    const rings = lite ? 5 : 14
    for (let k = 1; k <= rings; k++) {
      const base = k * (lite ? 70 : 34)
      const pts: string[] = []
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2
        const rr = base * (1 + 0.18 * Math.sin(a * lobes + ph + k * 0.35) + 0.08 * Math.sin(a * 7 + ph * 2))
        pts.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr * 0.8)}`)
      }
      out.push(<polyline key={`t${h}-${k}`} points={pts.join(' ')} />)
    }
  }
  return <g fill="none" stroke="currentColor" strokeWidth={lite ? 7 : 1.6}>{out}</g>
}

function rosette(r: () => number, lite: boolean) {
  const cx = W * (0.55 + r() * 0.3), cy = H * (0.35 + r() * 0.3)
  const n = lite ? 10 : 36
  const rx = 230 + r() * 90, ry = 60 + r() * 40
  const rot0 = r() * 180
  return (
    <g fill="none" stroke="currentColor" strokeWidth={lite ? 6 : 1.3} transform={`translate(${f(cx)} ${f(cy)})`}>
      {Array.from({ length: n }, (_, i) => <ellipse key={i} rx={rx} ry={ry} transform={`rotate(${f(rot0 + (i * 180) / n)})`} />)}
      {!lite && Array.from({ length: 6 }, (_, i) => <circle key={`c${i}`} r={rx * (0.35 + i * 0.13)} strokeDasharray="2 6" />)}
    </g>
  )
}

function blocks(r: () => number, lite: boolean) {
  const s = lite ? 76 : 30
  const ang = r() * Math.PI, freq = 0.006 + r() * 0.006, ph = r() * 10
  const out: ReactNode[] = []
  for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) {
    const v = (Math.sin((x * Math.cos(ang) + y * Math.sin(ang)) * freq + ph) + 1) / 2
    if (v < 0.35 || r() > v + 0.25) continue
    const o = f(0.25 + v * 0.75)
    out.push(<g key={`${x}-${y}`} opacity={o}><rect x={x + 2} y={y + 2} width={s - 4} height={s - 4} rx={lite ? 6 : 3} /><rect x={x + 2} y={y + 2} width={s - 4} height={lite ? 8 : 3} fill="#fff" opacity=".5" /></g>)
  }
  return <g fill="currentColor">{out}</g>
}

function facets(r: () => number, lite: boolean) {
  const out: ReactNode[] = []
  const fans = lite ? 2 : 4
  for (let k = 0; k < fans; k++) {
    const ax = r() * W, ay = r() < 0.5 ? 0 : H
    const blades = lite ? 4 : 9, start = r() * Math.PI * 2, span = Math.PI * (0.4 + r() * 0.5), len = 380 + r() * 300
    for (let i = 0; i < blades; i++) {
      const a1 = start + (span * i) / blades, a2 = start + (span * (i + 1)) / blades
      const p = `${f(ax)},${f(ay)} ${f(ax + Math.cos(a1) * len)},${f(ay + Math.sin(a1) * len)} ${f(ax + Math.cos(a2) * len)},${f(ay + Math.sin(a2) * len)}`
      out.push(<polygon key={`${k}-${i}`} points={p} fillOpacity={f(0.18 + ((i % 3) * 0.22))} />)
    }
  }
  return <g fill="currentColor" stroke="currentColor" strokeOpacity=".8" strokeWidth={lite ? 3 : 1.6}>{out}</g>
}

function brushed(r: () => number, lite: boolean) {
  const ang = -20 - r() * 30
  const lines = lite ? 30 : 180
  return (
    <g stroke="currentColor" transform={`rotate(${f(ang)} ${W / 2} ${H / 2})`}>
      {Array.from({ length: lines }, (_, i) => {
        const y = -300 + (i / lines) * 1140
        return <line key={i} x1={-300} x2={W + 300} y1={f(y)} y2={f(y)} strokeWidth={f((lite ? 3 : 0.8) + r() * (lite ? 3 : 1.4))} opacity={f(0.2 + r() * 0.8)} />
      })}
    </g>
  )
}

function halftone(r: () => number, lite: boolean) {
  const s = lite ? 60 : 22
  const fx = r() < 0.5 ? 0 : W, fy = r() < 0.5 ? 0 : H
  const reach = 700 + r() * 300
  const out: ReactNode[] = []
  for (let y = s / 2; y < H; y += s) for (let x = s / 2 + ((y / s) % 2 ? s / 2 : 0); x < W; x += s) {
    const d = Math.hypot(x - fx, y - fy) / reach
    const rad = (1 - d) * s * 0.48
    if (rad > 0.6) out.push(<circle key={`${x}-${y}`} cx={f(x)} cy={f(y)} r={f(rad)} />)
  }
  return <g fill="currentColor">{out}</g>
}

function arcs(r: () => number, lite: boolean) {
  const side = Math.floor(r() * 4)
  const cx = side === 0 ? -120 : side === 1 ? W + 120 : W * (0.2 + r() * 0.6)
  const cy = side < 2 ? H * (0.2 + r() * 0.6) : side === 2 ? -120 : H + 120
  const rings = lite ? 8 : 26
  return (
    <g fill="none" stroke="currentColor">
      {Array.from({ length: rings }, (_, i) => <circle key={i} cx={f(cx)} cy={f(cy)} r={140 + i * (lite ? 80 : 30)} strokeWidth={lite ? 7 : i % 4 === 0 ? 3 : 1.1} />)}
    </g>
  )
}

function mesh(r: () => number, lite: boolean) {
  const vx = W * (0.2 + r() * 0.6), vy = -H * (0.4 + r() * 0.6)
  const cols = lite ? 10 : 30, rows = lite ? 6 : 16
  const out: ReactNode[] = []
  for (let i = 0; i <= cols; i++) {
    const bx = -W * 0.6 + (i / cols) * W * 2.2
    out.push(<line key={`v${i}`} x1={f(vx)} y1={f(vy)} x2={f(bx)} y2={H} />)
  }
  for (let j = 1; j <= rows; j++) {
    const t = Math.pow(j / rows, 1.8)
    const y = vy + (H - vy) * t
    if (y > 0) out.push(<line key={`h${j}`} x1={0} x2={W} y1={f(y)} y2={f(y)} />)
  }
  return <g stroke="currentColor" strokeWidth={lite ? 5 : 2.2}>{out}</g>
}

function monogram(r: () => number, lite: boolean, initial: string) {
  const s = lite ? 150 : 96
  const rot = -18 + r() * 36
  const out: ReactNode[] = []
  for (let y = -s; y < H + s * 2; y += s * 0.9) for (let x = -s + ((y / s) % 2 ? s / 2 : 0); x < W + s; x += s) {
    out.push(<text key={`${x}-${y}`} x={f(x)} y={f(y)} fontSize={s * 0.78} fontWeight="700" fontFamily="var(--fonts-money), sans-serif" textAnchor="middle">{initial}</text>)
  }
  return <g fill="currentColor" transform={`rotate(${f(rot)} ${W / 2} ${H / 2})`}>{out}</g>
}

/** The artwork for one card. `lite` draws a lighter version for list thumbnails. */
export function CardArt({ pattern, seed, initial = 'Z', lite = false }: { pattern: PatternId; seed: number; initial?: string; lite?: boolean }) {
  if (pattern === 'plain') return null
  const r = rng(seed)
  const body = pattern === 'topo' ? topo(r, lite)
    : pattern === 'rosette' ? rosette(r, lite)
    : pattern === 'blocks' ? blocks(r, lite)
    : pattern === 'facets' ? facets(r, lite)
    : pattern === 'brushed' ? brushed(r, lite)
    : pattern === 'halftone' ? halftone(r, lite)
    : pattern === 'arcs' ? arcs(r, lite)
    : pattern === 'mesh' ? mesh(r, lite)
    : monogram(r, lite, initial)
  return <svg className="card-face-pattern" data-pattern={pattern} aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">{body}</svg>
}
