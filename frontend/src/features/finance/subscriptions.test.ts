import { describe, expect, it } from 'vitest'
import { isTransport, monthlyCost } from './subscriptions'

describe('monthlyCost', () => {
  it('turns weekly and yearly charges into a month', () => {
    expect(monthlyCost({ amount: 30, frequency: 'MONTHLY' })).toBe(30)
    expect(monthlyCost({ amount: 120, frequency: 'YEARLY' })).toBe(10)
    expect(monthlyCost({ amount: 12, frequency: 'WEEKLY' })).toBe(52)
  })
})

describe('isTransport', () => {
  it('knows transport by icon or name', () => {
    expect(isTransport({ icon: 'car', name: 'Carro' })).toBe(true)
    expect(isTransport({ icon: 'tag', name: 'Transporte' })).toBe(true)
    expect(isTransport({ icon: 'tag', name: 'Mercado' })).toBe(false)
    expect(isTransport(undefined)).toBe(false)
  })
})
