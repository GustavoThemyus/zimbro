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
