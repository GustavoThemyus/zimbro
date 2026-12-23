/** Points of the day line: centred on each day's column (or row), only for days that had something due. */
export function linePoints(pcts: (number | null)[], cell: number, band: number, pad = 8): [number, number][] {
  const out: [number, number][] = []
  pcts.forEach((p, i) => { if (p !== null) out.push([i * cell + cell / 2, pad + (1 - p / 100) * (band - pad * 2)]) })
  return out
}
