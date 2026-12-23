import { describe, expect, it } from 'vitest'
import { niceScale, smoothPath } from './scale'

describe('niceScale', () => {
  it('rounds the top up to a friendly step', () => {
    expect(niceScale([0, 37, 82])).toEqual({ min: 0, max: 100, step: 25 })
    expect(niceScale([1300, 800, 1000])).toEqual({ min: 0, max: 1500, step: 500 })
  })
  it('includes negatives', () => {
    const s = niceScale([-30, 70])
    expect(s.min).toBeLessThanOrEqual(-30)
    expect(s.max).toBeGreaterThanOrEqual(70)
  })
  it('never divides by zero on empty or flat data', () => {
    expect(niceScale([]).max).toBeGreaterThan(0)
    expect(niceScale([0, 0]).max).toBeGreaterThan(0)
  })
})

describe('smoothPath', () => {
  it('starts at the first point and ends at the last', () => {
    const d = smoothPath([[0, 10], [10, 0], [20, 5]])
    expect(d.startsWith('M0,10')).toBe(true)
    expect(d.endsWith('20,5')).toBe(true)
  })
})
