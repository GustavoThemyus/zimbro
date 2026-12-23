import type { FinGoal, LifeGoal } from '../../lib/types'

/** Pure helpers of the Goals page and the Home strip (no React, so they are tested directly). */

export const stepsDone = (g: LifeGoal) => g.steps.filter((s) => s.doneOn).length

/** 0…1: steps ticked over total, or the number over its target (capped). */
export function lifeProgress(g: LifeGoal): number {
  if (g.mode === 'NUMBER') return g.target && g.target > 0 ? Math.min(1, g.current / g.target) : 0
  return g.steps.length ? stepsDone(g) / g.steps.length : 0
}

export const financeProgress = (g: FinGoal) => (g.target > 0 ? Math.min(1, g.saved / g.target) : 0)

export const nextStep = (g: LifeGoal) => g.steps.find((s) => !s.doneOn) ?? null

export type AnyGoal = { kind: 'life'; goal: LifeGoal } | { kind: 'finance'; goal: FinGoal }

const progressOf = (x: AnyGoal) => (x.kind === 'life' ? lifeProgress(x.goal) : financeProgress(x.goal))

/**
 * Every goal of both kinds in the page's order: open ones first, by nearest deadline (none last), then the most
 * advanced; reached ones after, most recent first.
 */
export function orderGoals(life: LifeGoal[], finance: FinGoal[]): AnyGoal[] {
  const all: AnyGoal[] = [...life.map((goal) => ({ kind: 'life' as const, goal })), ...finance.map((goal) => ({ kind: 'finance' as const, goal }))]
  return all.sort((a, b) => {
    const ra = a.goal.completedOn, rb = b.goal.completedOn
    if (!!ra !== !!rb) return ra ? 1 : -1
    if (ra && rb) return rb.localeCompare(ra)
    const da = a.goal.deadline, db = b.goal.deadline
    if (da !== db) { if (!da) return 1; if (!db) return -1; return da.localeCompare(db) }
    return progressOf(b) - progressOf(a)
  })
}

/** The Home strip: open goals only, in the page's order, at most `max`. */
export const stripGoals = (life: LifeGoal[], finance: FinGoal[], max = 6) => orderGoals(life, finance).filter((x) => !x.goal.completedOn).slice(0, max)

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

/** Pace of a life goal: steps or number. */
export function lifePace(g: LifeGoal, today: string): Pace | null {
  if (g.completedOn) return null
  return g.mode === 'NUMBER' ? pace(g.current, g.target ?? 0, g.createdOn, g.deadline, today) : pace(stepsDone(g), g.steps.length, g.createdOn, g.deadline, today)
}

export const financePace = (g: FinGoal, today: string) => (g.completedOn ? null : pace(g.saved, g.target, g.createdOn, g.deadline, today))

/** Today on the device as YYYY-MM-DD (local calendar). */
export function localToday(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
