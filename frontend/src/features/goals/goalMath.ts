import type { FinGoal, LifeGoal } from '../../lib/types'

/** Pure helpers of the Goals page and the Home strip (no React, so they are tested directly). */

export const stepsDone = (g: LifeGoal) => g.steps.filter((s) => s.doneOn).length

/** Each part that is on, 0…1: steps ticked over total, the number over its target, money saved over its target (capped). */
export function partProgress(g: LifeGoal): { part: keyof LifeGoal['parts']; value: number }[] {
  const out: { part: keyof LifeGoal['parts']; value: number }[] = []
  if (g.parts.steps) out.push({ part: 'steps', value: g.steps.length ? stepsDone(g) / g.steps.length : 0 })
  if (g.parts.number) out.push({ part: 'number', value: g.target && g.target > 0 ? Math.min(1, g.current / g.target) : 0 })
  if (g.parts.money && g.money) out.push({ part: 'money', value: g.money.target > 0 ? Math.min(1, g.money.saved / g.money.target) : 0 })
  return out
}

/** 0…1: the average of the parts that are on. */
export function lifeProgress(g: LifeGoal): number {
  const p = partProgress(g)
  return p.length ? p.reduce((a, x) => a + x.value, 0) / p.length : 0
}

export const financeProgress = (g: FinGoal) => (g.target > 0 ? Math.min(1, g.saved / g.target) : 0)

export const nextStep = (g: LifeGoal) => g.steps.find((s) => !s.doneOn) ?? null

/** Open goals first, by nearest deadline (none last), then the most advanced; reached ones after, most recent first. */
export function orderGoals(goals: LifeGoal[]): LifeGoal[] {
  return [...goals].sort((a, b) => {
    const ra = a.completedOn, rb = b.completedOn
    if (!!ra !== !!rb) return ra ? 1 : -1
    if (ra && rb) return rb.localeCompare(ra)
    const da = a.deadline, db = b.deadline
    if (da !== db) { if (!da) return 1; if (!db) return -1; return da.localeCompare(db) }
    return lifeProgress(b) - lifeProgress(a)
  })
}

/** The Home strip: open goals only, in the page's order, at most `max`. */
export const stripGoals = (goals: LifeGoal[], max = 6) => orderGoals(goals).filter((g) => !g.completedOn).slice(0, max)

/** The areas in use, in the form's order; the page's filter only shows with two or more. */
export const GOAL_AREAS = ['PERSONAL', 'PROFESSIONAL', 'FINANCIAL', 'HEALTH', 'STUDY', 'RELATIONSHIP', 'OTHER'] as const
export const areasInUse = (goals: LifeGoal[]) => GOAL_AREAS.filter((a) => goals.some((g) => g.areas.includes(a)))

/** A number as people write it (up to 2 decimals, no trailing zeros). */
export const formatNumber = (n: number, lng: string) => new Intl.NumberFormat(lng, { maximumFractionDigits: 2 }).format(n)

/** A deadline (YYYY-MM-DD) as a short date in the user's language, read as a calendar day. */
export function formatDay(iso: string, lng: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(lng, { day: 'numeric', month: 'short', year: 'numeric' })
}

export type PaceStatus = 'AHEAD' | 'ON_TRACK' | 'BEHIND'
/**
 * Where an open goal with a deadline stands against an even pace from the day it was made to its deadline.
 * left: what is still missing (money, number or steps); daysLeft counts today; perDay/perWeek what it takes from now.
 * null when there is no deadline, it is reached, or nothing is missing.
 */
export interface Pace { status: PaceStatus; daysLeft: number; left: number; perDay: number; perWeek: number }

const dayNum = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000 }

export function pace(done: number, total: number, createdOn: string, deadline: string | null, today: string, tolerance = 0.05): Pace | null {
  if (!deadline || total <= 0 || done >= total) return null
  const start = dayNum(createdOn), end = dayNum(deadline), now = dayNum(today)
  const span = Math.max(1, end - start)
  const expected = Math.min(1, Math.max(0, (now - start) / span))
  const actual = done / total
  const status: PaceStatus = now > end || actual < expected - tolerance ? 'BEHIND' : actual > expected + tolerance ? 'AHEAD' : 'ON_TRACK'
  const daysLeft = Math.max(0, end - now + 1)
  const left = total - done
  return { status, daysLeft, left, perDay: daysLeft ? left / daysLeft : left, perWeek: daysLeft ? (left / daysLeft) * 7 : left }
}

/** Pace of a goal with a single part (steps, number or money); several parts have no single pace. */
export function lifePace(g: LifeGoal, today: string): Pace | null {
  if (g.completedOn) return null
  const on = partProgress(g)
  if (on.length !== 1) return null
  if (on[0].part === 'number') return pace(g.current, g.target ?? 0, g.createdOn, g.deadline, today)
  if (on[0].part === 'money' && g.money) return pace(g.money.saved, g.money.target, g.createdOn, g.deadline, today)
  return pace(stepsDone(g), g.steps.length, g.createdOn, g.deadline, today)
}

export const financePace = (g: FinGoal, today: string) => (g.completedOn ? null : pace(g.saved, g.target, g.createdOn, g.deadline, today))

/** Today on the device as YYYY-MM-DD (local calendar). */
export function localToday(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
