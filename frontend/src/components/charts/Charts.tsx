import { useId, useState, type ReactNode } from 'react'
import { styled } from 'styled-system/jsx'
import { niceScale, smoothPath } from './scale'
import { useWidth } from './useWidth'

/** label goes under the axis; tip (optional) is the longer text in the tooltip, e.g. a date range. */
export interface Point { label: string; value: number; tip?: string }
export interface Series { key: string; label: string; color: string }
type Fmt = (v: number) => string

const AXIS = { left: 44, right: 8, top: 10, bottom: 26 }

/** Readable table for screen readers: the chart itself is drawn for the eye. */
function SrTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
    </table>
  )
}

/** Small glass bubble above the hovered point. */
function Tip({ x, w, children }: { x: number; w: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 70), w - 70)
  return <div className="chart-tip" style={{ left }} aria-hidden>{children}</div>
}

function Grid({ w, h, scale, fmt }: { w: number; h: number; scale: ReturnType<typeof niceScale>; fmt: Fmt }) {
  const y = (v: number) => AXIS.top + (1 - (v - scale.min) / (scale.max - scale.min)) * (h - AXIS.top - AXIS.bottom)
  const lines: number[] = []
  for (let v = scale.min; v <= scale.max + 1e-9; v += scale.step) lines.push(v)
  return (
    <g aria-hidden>
      {lines.map((v) => (
        <g key={v}>
          <line x1={AXIS.left} x2={w - AXIS.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'chart-zero' : 'chart-grid'} />
          <text x={AXIS.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="chart-axis">{fmt(v)}</text>
        </g>
      ))}
    </g>
  )
}

/** Ruler marks on the baseline, the same motif as the progress bars. */
function Ruler({ xs, h }: { xs: number[]; h: number }) {
  return <g aria-hidden>{xs.map((x, i) => <line key={i} x1={x} x2={x} y1={h - AXIS.bottom} y2={h - AXIS.bottom + 4} className="chart-tick" />)}</g>
}

function every(n: number, w: number) { return Math.max(1, Math.ceil(n / Math.max(2, Math.floor((w - AXIS.left) / 46)))) }
/** Labels are counted back from the last one, so the newest point always has its label and none collide at the end. */
const shows = (i: number, n: number, step: number) => (n - 1 - i) % step === 0

/* ---------------- line ---------------- */
export function LineChart({ points, color = 'var(--accent)', format = String, tipFormat, height = 180, label }: {
  points: Point[]; color?: string; format?: Fmt; tipFormat?: Fmt; height?: number; label: string
}) {
  const tip = tipFormat ?? format
  const [ref, w] = useWidth<HTMLDivElement>()
  const id = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const scale = niceScale(points.map((p) => p.value))
  const innerW = w - AXIS.left - AXIS.right
  const x = (i: number) => AXIS.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
  const y = (v: number) => AXIS.top + (1 - (v - scale.min) / (scale.max - scale.min)) * (height - AXIS.top - AXIS.bottom)
  const pts = points.map((p, i) => [x(i), y(p.value)] as [number, number])
  const d = smoothPath(pts)
  const base = y(Math.max(scale.min, 0))
  const area = pts.length ? `${d} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z` : ''
  const step = every(points.length, w)
  const last = pts[pts.length - 1]
  const pick = (cx: number) => setHover(Math.round(((cx - AXIS.left) / innerW) * (points.length - 1)))
  return (
    <styled.div ref={ref} position="relative" w="full" className="chart">
      <svg width={w} height={height} role="img" aria-label={label}
        onPointerMove={(e) => pick(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".22" /><stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <Grid w={w} h={height} scale={scale} fmt={format} />
        <Ruler xs={pts.map((p) => p[0])} h={height} />
        {points.map((p, i) => shows(i, points.length, step) && (
          <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="chart-axis" aria-hidden>{p.label}</text>
        ))}
        <path d={area} fill={`url(#a${id})`} className="chart-area" />
        <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" pathLength={1} className="chart-line" style={{ filter: `drop-shadow(0 0 4px color-mix(in srgb, ${color} 35%, transparent))` }} />
        {last && hover === null && <circle cx={last[0]} cy={last[1]} r="3.5" fill={color} className="chart-dot" />}
        {hover !== null && pts[hover] && (
          <g aria-hidden>
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1={AXIS.top} y2={height - AXIS.bottom} className="chart-cross" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="4" fill={color} stroke="var(--canvas)" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && points[hover] && <Tip x={pts[hover][0]} w={w}><span>{points[hover].tip ?? points[hover].label}</span><b>{tip(points[hover].value)}</b></Tip>}
      <SrTable caption={label} head={['', label]} rows={points.map((p) => [p.tip ?? p.label, tip(p.value)])} />
    </styled.div>
  )
}

/* ---------------- columns ---------------- */
export function BarChart({ labels, tipLabels, series, values, format = String, tipFormat, height = 180, label }: {
  labels: string[]; tipLabels?: string[]; series: Series[]; values: number[][]; format?: Fmt; tipFormat?: Fmt; height?: number; label: string
}) {
  const tip = tipFormat ?? format
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const scale = niceScale(values.flat())
  const innerW = w - AXIS.left - AXIS.right
  const slot = innerW / Math.max(1, labels.length)
  // bars take most of their slot: little air between values, a hairline between the series of one group
  const gap = Math.min(2, slot * 0.05)
  const barW = Math.max(3, Math.min(28, (slot * 0.8 - gap * (series.length - 1)) / series.length))
  const y = (v: number) => AXIS.top + (1 - (v - scale.min) / (scale.max - scale.min)) * (height - AXIS.top - AXIS.bottom)
  const zero = y(Math.max(scale.min, 0))
  const cx = (i: number) => AXIS.left + slot * i + slot / 2
  const step = every(labels.length, w)
  return (
    <styled.div ref={ref} position="relative" w="full" className="chart">
      <svg width={w} height={height} role="img" aria-label={label}
        onPointerMove={(e) => setHover(Math.min(labels.length - 1, Math.max(0, Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - AXIS.left) / slot))))}
        onPointerLeave={() => setHover(null)}>
        <Grid w={w} h={height} scale={scale} fmt={format} />
        {hover !== null && <rect x={AXIS.left + slot * hover} y={AXIS.top} width={slot} height={height - AXIS.top - AXIS.bottom} className="chart-band" aria-hidden />}
        {labels.map((l, i) => {
          const groupW = barW * series.length + gap * (series.length - 1)
          return (
            <g key={i}>
              {series.map((s, k) => {
                const v = values[k]?.[i] ?? 0
                const top = Math.min(y(v), zero), hgt = Math.max(v === 0 ? 0 : 1.5, Math.abs(zero - y(v)))
                return <rect key={s.key} x={cx(i) - groupW / 2 + k * (barW + gap)} y={top} width={barW} height={hgt} rx={Math.min(4, barW / 2)} fill={s.color}
                  className="chart-bar" style={{ transformOrigin: `0 ${zero}px`, animationDelay: `${Math.min(i * 12, 300)}ms`, animationDuration: `calc(var(--dur-open) - ${Math.min(i * 12, 300)}ms)`, opacity: hover === null || hover === i ? 1 : 0.55 }} />
              })}
              {shows(i, labels.length, step) && <text x={cx(i)} y={height - 6} textAnchor="middle" className="chart-axis" aria-hidden>{l}</text>}
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <Tip x={cx(hover)} w={w}>
          <span>{tipLabels?.[hover] ?? labels[hover]}</span>
          {series.map((s, k) => <b key={s.key}><i style={{ background: s.color }} />{series.length > 1 ? `${s.label} ` : ''}{tip(values[k]?.[hover] ?? 0)}</b>)}
        </Tip>
      )}
      {series.length > 1 && (
        <styled.div display="flex" gap="4" mt="2" fontSize="12px" color="muted" aria-hidden>
          {series.map((s) => <styled.span key={s.key} display="inline-flex" alignItems="center" gap="1.5"><i className="chart-key" style={{ background: s.color }} />{s.label}</styled.span>)}
        </styled.div>
      )}
      <SrTable caption={label} head={['', ...series.map((s) => s.label)]} rows={labels.map((l, i) => [tipLabels?.[i] ?? l, ...series.map((_, k) => tip(values[k]?.[i] ?? 0))])} />
    </styled.div>
  )
}

/* ---------------- radar ---------------- */
export function RadarChart({ axes, color = 'var(--accent)', max = 100, label, maxSize = 340, format = (v: number) => `${Math.round(v)}` }: {
  axes: Point[]; color?: string; max?: number; label: string; maxSize?: number; format?: Fmt
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const size = Math.min(w, maxSize)
  const c = size / 2, r = size / 2 - 52
  const n = axes.length
  const at = (i: number, k: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2
    return [c + Math.cos(a) * r * k, c + Math.sin(a) * r * k] as const
  }
  const ring = (k: number) => axes.map((_, i) => at(i, k).join(',')).join(' ')
  const shape = axes.map((p, i) => at(i, Math.max(0.02, Math.min(1, p.value / max))).join(',')).join(' ')
  return (
    <styled.div ref={ref} position="relative" w="full" display="flex" justifyContent="center" className="chart">
      <svg width={size} height={size} role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
        <g aria-hidden>
          {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={ring(k)} className={k === 1 ? 'chart-zero' : 'chart-grid'} fill="none" />)}
          {axes.map((_, i) => { const [x, y] = at(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="chart-grid" /> })}
        </g>
        <g className="chart-radar" style={{ transformOrigin: `${c}px ${c}px` }}>
          <polygon points={shape} fill={color} fillOpacity=".18" stroke={color} strokeWidth="2" strokeLinejoin="round"
            style={{ filter: `drop-shadow(0 0 6px color-mix(in srgb, ${color} 30%, transparent))` }} />
          {axes.map((p, i) => { const [x, y] = at(i, Math.max(0.02, Math.min(1, p.value / max))); return <circle key={i} cx={x} cy={y} r={hover === i ? 4.5 : 3} fill={color} /> })}
        </g>
        {axes.map((p, i) => {
          const [x, y] = at(i, 1.17)
          const anchor = Math.abs(x - c) < 4 ? 'middle' : x > c ? 'start' : 'end'
          return (
            <g key={i} onPointerEnter={() => setHover(i)} style={{ cursor: 'default' }}>
              <text x={x} y={y} dy="0.32em" textAnchor={anchor} className={hover === i ? 'chart-label chart-label-on' : 'chart-label'}>{p.label}</text>
              <text x={x} y={y + 14} dy="0.32em" textAnchor={anchor} className="chart-axis">{format(p.value)}</text>
            </g>
          )
        })}
      </svg>
      <SrTable caption={label} head={['', label]} rows={axes.map((p) => [p.label, format(p.value)])} />
    </styled.div>
  )
}
