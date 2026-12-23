/** Points of the day line: centred on each day's column (or row), only for days that had something due. */
export function linePoints(pcts: (number | null)[], cell: number, band: number, pad = 8): [number, number][] {
  const out: [number, number][] = []
  pcts.forEach((p, i) => { if (p !== null) out.push([i * cell + cell / 2, pad + (1 - p / 100) * (band - pad * 2)]) })
  return out
}

export interface WeekSpan { start: number; len: number; pct: number | null }

/** Monday-to-Sunday blocks of the month (first and last may be short), each with the share of due habits met in it so far. */
export function weekSpans(days: { day: string; due: number; met: number; pct: number | null }[]): WeekSpan[] {
  const out: WeekSpan[] = []
  let cur: WeekSpan & { due: number; met: number } | null = null
  days.forEach((d, i) => {
    const monday = new Date(`${d.day}T12:00:00`).getDay() === 1
    if (!cur || monday) { if (cur) out.push(close(cur)); cur = { start: i, len: 0, pct: null, due: 0, met: 0 } }
    cur.len++
    if (d.pct !== null) { cur.due += d.due; cur.met += d.met }
  })
  if (cur) out.push(close(cur))
  return out
}
function close(w: WeekSpan & { due: number; met: number }): WeekSpan {
  return { start: w.start, len: w.len, pct: w.due ? Math.round((w.met * 100) / w.due) : null }
}

/** Empty slots before day 1 in a Sunday-first calendar. */
export function leadingBlanks(firstDay: string): number {
  return new Date(`${firstDay}T12:00:00`).getDay()
}
