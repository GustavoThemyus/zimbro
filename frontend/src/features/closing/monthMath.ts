import type { ClosingMonthQuestion } from '../../lib/types'

/**
 * How one answer colours its day: 'pos' / 'neg' for yes-no and choices (by the user's own rule), a level 1–4 for
 * scales and numbers (numbers against the month's largest), 'dot' for free text, null for no answer.
 */
export type Tone = 'pos' | 'neg' | 'dot' | 1 | 2 | 3 | 4

export function tones(q: ClosingMonthQuestion): Record<string, Tone> {
  const out: Record<string, Tone> = {}
  const nums = q.answers.map((a) => Number(a.value.replace(',', '.'))).filter((n) => Number.isFinite(n) && n > 0)
  const max = nums.length ? Math.max(...nums) : 0
  for (const a of q.answers) {
    if (!a.value.trim()) continue
    if (q.type === 'TEXT') out[a.day] = 'dot'
    else if (q.type === 'SCALE') { const n = Number(a.value); if (n >= 1) out[a.day] = Math.min(4, Math.max(1, Math.ceil(n * 0.8))) as Tone }
    else if (q.type === 'NUMBER') { const n = Number(a.value.replace(',', '.')); if (Number.isFinite(n) && max > 0) out[a.day] = (n <= 0 ? 'neg' : Math.max(1, Math.ceil((n / max) * 4))) as Tone }
    else out[a.day] = a.positive ? 'pos' : 'neg'
  }
  return out
}

/** Days of a month (YYYY-MM) as YYYY-MM-DD. */
export function monthDays(ym: string): string[] {
  const [y, m] = ym.split('-').map(Number)
  const n = new Date(y, m, 0).getDate()
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
