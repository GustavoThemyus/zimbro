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

/** The days it takes a habit to form: what the "n/66" beside a habit counts to. */
export const FORMED_DAYS = 66

/**
 * This week against the last one, over the same days so far (Monday up to today), counting every habit done.
 * pct: change in percent, null when last week had nothing to compare with.
 */
export function weekCompare(week: { doneAny: number; today: boolean }[], lastWeek: { doneAny: number }[]) {
  const upto = Math.max(0, week.findIndex((d) => d.today))
  const n = upto + 1
  const now = week.slice(0, n).reduce((a, d) => a + d.doneAny, 0)
  const before = lastWeek.slice(0, n).reduce((a, d) => a + d.doneAny, 0)
  return { now, before, pct: before ? Math.round(((now - before) / before) * 100) : null }
}

/** Today's habits split the way the Today list filters them. */
export function splitToday<T extends { status: 'DONE' | 'SKIP' | null }>(habits: T[]) {
  return { all: habits, todo: habits.filter((h) => !h.status), done: habits.filter((h) => h.status === 'DONE'), skipped: habits.filter((h) => h.status === 'SKIP') }
}
