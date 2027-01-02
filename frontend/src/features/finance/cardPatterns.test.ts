import { describe, expect, it } from 'vitest'
import { rng, seedOf } from './cardSeeds'

describe('card pattern seeds', () => {
  it('gives the same card the same seed and sequence', () => {
    expect(seedOf('card-1')).toBe(seedOf('card-1'))
    const a = rng(seedOf('card-1')), b = rng(seedOf('card-1'))
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('gives different cards different variations', () => {
    expect(seedOf('card-1')).not.toBe(seedOf('card-2'))
    expect(rng(seedOf('card-1'))()).not.toBe(rng(seedOf('card-2'))())
  })
  it('stays within 0..1', () => {
    const r = rng(42)
    for (let i = 0; i < 200; i++) { const v = r(); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1) }
  })
})
