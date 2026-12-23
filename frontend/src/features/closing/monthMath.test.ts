import { describe, expect, it } from 'vitest'
import type { ClosingMonthQuestion } from '../../lib/types'
import { monthDays, shiftMonth, tones } from './monthMath'

const q = (type: ClosingMonthQuestion['type'], answers: [string, string, boolean][]): ClosingMonthQuestion =>
  ({ id: 'q', topic: 'ROUTINE', prompt: 'P', type, answers: answers.map(([day, value, positive]) => ({ day, value, positive })) })

describe('closing month', () => {
  it('colours yes-no by the rule, scales and numbers by level, text as a dot', () => {
    expect(tones(q('YESNO', [['2026-12-01', 'yes', true], ['2026-12-02', 'no', false]]))).toEqual({ '2026-12-01': 'pos', '2026-12-02': 'neg' })
    expect(tones(q('SCALE', [['2026-12-01', '1', false], ['2026-12-02', '5', true], ['2026-12-03', '3', false]]))).toEqual({ '2026-12-01': 1, '2026-12-02': 4, '2026-12-03': 3 })
    expect(tones(q('NUMBER', [['2026-12-01', '100', true], ['2026-12-02', '25', false], ['2026-12-03', '0', false]]))).toEqual({ '2026-12-01': 4, '2026-12-02': 1, '2026-12-03': 'neg' })
    expect(tones(q('TEXT', [['2026-12-01', 'Aprendi a raspagem', false], ['2026-12-02', '', false]]))).toEqual({ '2026-12-01': 'dot' })
  })
  it('lists the days of a month and moves between months', () => {
    expect(monthDays('2026-02')).toHaveLength(28)
    expect(monthDays('2026-12').at(-1)).toBe('2026-12-31')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})
