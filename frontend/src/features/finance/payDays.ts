import type { PayDay, PayPlan } from '../../lib/types'

/** The days worth showing: what is still late, the last one received, and the next few. */
export function visibleDays(days: PayDay[], today: string, ahead = 3): PayDay[] {
  const past = days.filter((d) => d.dueOn <= today)
  const late = past.filter((d) => d.late)
  const lastDone = [...past].reverse().find((d) => d.received)
  const next = days.filter((d) => d.dueOn > today).slice(0, ahead)
  return [...new Map([...late, ...(lastDone ? [lastDone] : []), ...next].map((d) => [d.dueOn, d])).values()].sort((a, b) => a.dueOn.localeCompare(b.dueOn))
}

/** Pay days an income dated `date` could be paying: not yet received, up to 20 days away. */
export function openDaysNear(plans: PayPlan[], date: string): { plan: PayPlan; day: PayDay }[] {
  const t = new Date(`${date}T12:00:00`).getTime()
  return plans.filter((p) => p.active).flatMap((plan) => plan.payDays.filter((d) => !d.received && Math.abs(new Date(`${d.dueOn}T12:00:00`).getTime() - t) <= 20 * 864e5).map((day) => ({ plan, day })))
    .sort((a, b) => Math.abs(new Date(`${a.day.dueOn}T12:00:00`).getTime() - t) - Math.abs(new Date(`${b.day.dueOn}T12:00:00`).getTime() - t))
}

/** The latest of these days of the month on or before `today` (this month or the one before), as an ISO date. */
export function lastPayDay(days: number[], today: string): string {
  const [y, m] = today.split('-').map(Number)
  const iso = (yy: number, mm: number, d: number) => {
    const last = new Date(yy, mm, 0).getDate()
    return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`
  }
  const prev = m === 1 ? [y - 1, 12] : [y, m - 1]
  const all = days.flatMap((d) => [iso(y, m, d), iso(prev[0], prev[1], d)]).filter((d) => d <= today).sort()
  return all[all.length - 1] ?? today
}
