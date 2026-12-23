import { describe, expect, it } from 'vitest'
import { linePoints, splitToday, weekCompare } from './gridMath'

describe('linePoints', () => {
  it('puts one point in the middle of each day that had something due', () => {
    const pts = linePoints([100, null, 0, 50], 26, 64)
    expect(pts.map((p) => p[0])).toEqual([13, 65, 91])
  })
  it('maps 100% to the top and 0% to the bottom of the band, inside the padding', () => {
    const [top, bottom] = linePoints([100, 0], 26, 64, 8)
    expect(top[1]).toBe(8)
    expect(bottom[1]).toBe(56)
  })
})

import { leadingBlanks, weekSpans } from './gridMath'

describe('weekSpans', () => {
  it('splits the month at Mondays and averages only the days that counted', () => {
    // 1 Dec 2026 is a Tuesday: first block Tue–Sun (6 days)
    const days = Array.from({ length: 31 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, '0')}`, due: 2, met: i < 6 ? 1 : 2, pct: i < 23 ? 50 : null }))
    const w = weekSpans(days)
    expect(w.map((x) => x.len)).toEqual([6, 7, 7, 7, 4])
    expect(w[0].pct).toBe(50)
    expect(w[1].pct).toBe(100)
    expect(w[4].pct).toBeNull()
  })
})

describe('leadingBlanks', () => {
  it('counts the empty slots before day 1 when weeks start on Sunday', () => {
    expect(leadingBlanks('2026-12-01')).toBe(2)
    expect(leadingBlanks('2026-11-01')).toBe(0)
  })
})

describe('week against last week', () => {
  const wk = (vals: number[], today: number) => vals.map((v, i) => ({ doneAny: v, today: i === today }))
  it('compares the same days so far', () => {
    // Wednesday: 2+3+1 now against 2+2+1 last week; Thursday on of last week does not count yet
    expect(weekCompare(wk([2, 3, 1, 0, 0, 0, 0], 2), wk([2, 2, 1, 9, 9, 9, 9], -1))).toEqual({ now: 6, before: 5, pct: 20 })
  })
  it('has no percent when last week was empty', () => {
    expect(weekCompare(wk([1, 0, 0, 0, 0, 0, 0], 0), wk([0, 0, 0, 0, 0, 0, 0], -1)).pct).toBeNull()
  })
})

describe('today split', () => {
  it('puts each habit in its tab', () => {
    const r = splitToday([{ status: null }, { status: 'DONE' as const }, { status: 'SKIP' as const }, { status: null }])
    expect([r.todo.length, r.done.length, r.skipped.length]).toEqual([2, 1, 1])
  })
  it('keeps every habit in the user order under All', () => {
    const list = [{ status: 'DONE' as const, id: 'a' }, { status: null, id: 'b' }, { status: 'SKIP' as const, id: 'c' }]
    expect(splitToday(list).all.map((h) => h.id)).toEqual(['a', 'b', 'c'])
  })
})
