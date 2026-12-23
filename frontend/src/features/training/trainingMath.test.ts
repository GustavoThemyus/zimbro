import { describe, expect, it } from 'vitest'
import { restToday } from './trainingMath'

const week = (sessions: number[], todayIdx: number) => sessions.map((n, i) => ({ day: `2026-12-${String(21 + i).padStart(2, '0')}`, sessions: n, today: i === todayIdx }))

describe('rest day', () => {
  it('is never a rest day once something was logged today', () => {
    expect(restToday(week([1, 1, 1, 0, 0, 0, 0], 2), 3, 3, '2026-12-23', '2026-12-23')).toBe(false)
  })
  it('rests once the weekly goal is met', () => {
    expect(restToday(week([1, 1, 1, 0, 0, 0, 0], 3), 3, 3, '2026-12-23', '2026-12-24')).toBe(true)
  })
  it('rests the day after a session while the rest of the week still has room', () => {
    // Wednesday, trained Tuesday, 1 of 3 done: Thu..Sun leave 4 days for 2 more
    expect(restToday(week([0, 1, 0, 0, 0, 0, 0], 2), 3, 1, '2026-12-22', '2026-12-23')).toBe(true)
    // Saturday, 1 of 3 done: only Sunday left, so today counts
    expect(restToday(week([0, 0, 0, 0, 1, 0, 0], 5), 3, 1, '2026-12-25', '2026-12-26')).toBe(false)
  })
  it('does not call a day off when there was no session yesterday', () => {
    expect(restToday(week([1, 0, 0, 0, 0, 0, 0], 2), 3, 1, '2026-12-21', '2026-12-23')).toBe(false)
  })
})
