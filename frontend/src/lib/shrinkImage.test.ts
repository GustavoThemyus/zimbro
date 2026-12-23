import { describe, expect, it } from 'vitest'
import { fitWithin } from './shrinkImage'

describe('fitWithin', () => {
  it('shrinks the longest side to the limit and keeps the proportion', () => {
    expect(fitWithin(4032, 3024, 1200)).toEqual([1200, 900])
    expect(fitWithin(3024, 4032, 1200)).toEqual([900, 1200])
  })
  it('never enlarges a small picture', () => {
    expect(fitWithin(640, 480, 1200)).toEqual([640, 480])
  })
})
