import { describe, expect, it } from 'vitest'
import { linePoints } from './gridMath'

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
