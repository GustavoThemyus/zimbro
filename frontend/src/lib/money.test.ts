import { describe, expect, it } from 'vitest'
import { convert, formatMoney } from './money'
import type { FxRate } from './types'

const rates: FxRate[] = [
  { code: 'USD', kind: 'fiat', usdPerUnit: 1, fetchedAt: '' },
  { code: 'BRL', kind: 'fiat', usdPerUnit: 0.2, fetchedAt: '' },
  { code: 'EUR', kind: 'fiat', usdPerUnit: 1.25, fetchedAt: '' },
  { code: 'BTC', kind: 'crypto', usdPerUnit: 50000, fetchedAt: '' },
]

describe('convert', () => {
  it('is identity for same currency', () => expect(convert(10, 'BRL', 'BRL', rates)).toBe(10))
  it('pivots through USD', () => {
    expect(convert(100, 'BRL', 'USD', rates)).toBeCloseTo(20)
    expect(convert(100, 'BRL', 'EUR', rates)).toBeCloseTo(16)
    expect(convert(1, 'BTC', 'BRL', rates)).toBeCloseTo(250000)
  })
  it('returns null when a rate is missing', () => expect(convert(1, 'BRL', 'SOL', rates)).toBeNull())
})

describe('formatMoney', () => {
  it('formats fiat with locale', () => {
    expect(formatMoney(1234.5, 'BRL', 'pt-BR').replace(/\s/g, ' ')).toBe('R$ 1.234,50')
    expect(formatMoney(1234.5, 'USD', 'en')).toBe('$1,234.50')
  })
  it('shows crypto with code and more decimals for small amounts', () => {
    expect(formatMoney(0.00123456, 'BTC', 'en')).toContain('BTC')
    expect(formatMoney(0.00123456, 'BTC', 'en')).toContain('0.001235')
  })
})
