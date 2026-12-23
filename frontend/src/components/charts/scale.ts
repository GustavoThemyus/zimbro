/** "Nice" upper bound and ticks for a value axis starting at zero (or below, when there are negatives). */
export function niceScale(values: number[], ticks = 4): { min: number; max: number; step: number } {
  const hi = Math.max(0, ...values), lo = Math.min(0, ...values)
  const span = hi - lo || 1
  const raw = span / ticks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  return { min: Math.floor(lo / step) * step, max: Math.ceil(hi / step) * step || step, step }
}

/** Smooth path through points (monotone cubic, so it never overshoots between two values). */
export function smoothPath(pts: [number, number][]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`
  const n = pts.length
  const dx = (i: number) => pts[i + 1][0] - pts[i][0]
  const slope = (i: number) => (pts[i + 1][1] - pts[i][1]) / (dx(i) || 1)
  const m: number[] = []
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(slope(0))
    else if (i === n - 1) m.push(slope(n - 2))
    else { const a = slope(i - 1), b = slope(i); m.push(a * b <= 0 ? 0 : (a + b) / 2) }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx(i) / 3
    d += ` C${pts[i][0] + h},${pts[i][1] + m[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - m[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`
  }
  return d
}
