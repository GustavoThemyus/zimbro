import { describe, expect, it } from 'vitest'
import { bmi, bmiBand, bmiPos, healthyRange } from './bmi'

describe('bmi', () => {
  it('is weight over height squared, one decimal', () => {
    expect(bmi(175, 73)).toBe(23.8)
    expect(bmi(160, 77)).toBe(30.1)
  })
  it('is null without valid numbers', () => {
    expect(bmi(0, 70)).toBeNull()
    expect(bmi(175, 0)).toBeNull()
  })
  it('falls in the WHO bands at their edges', () => {
    expect(bmiBand(18.4)).toBe('UNDER')
    expect(bmiBand(18.5)).toBe('NORMAL')
    expect(bmiBand(24.9)).toBe('NORMAL')
    expect(bmiBand(25)).toBe('OVER')
    expect(bmiBand(30)).toBe('OBESE1')
    expect(bmiBand(35)).toBe('OBESE2')
    expect(bmiBand(41)).toBe('OBESE3')
  })
  it('gives the healthy weight range for a height', () => {
    expect(healthyRange(175)).toEqual([56.7, 76.3])
  })
  it('places values on a 15 to 40 scale', () => {
    expect(bmiPos(15)).toBe(0)
    expect(bmiPos(27.5)).toBe(50)
    expect(bmiPos(50)).toBe(100)
  })
})
