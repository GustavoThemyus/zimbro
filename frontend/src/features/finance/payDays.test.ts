import { describe, expect, it } from 'vitest'
import type { PayDay, PayPlan } from '../../lib/types'
import { lastPayDay, openDaysNear, visibleDays } from './payDays'

const day = (dueOn: string, received = false, late = false): PayDay => ({ dueOn, received, late, receivedOn: null, txId: null })

describe('visibleDays', () => {
  it('keeps what is late, the last received and the next three', () => {
    const days = [day('2026-10-05', true), day('2026-11-05', false, true), day('2026-12-05', true), day('2027-01-05'), day('2027-02-05'), day('2027-03-05'), day('2027-04-05')]
    expect(visibleDays(days, '2026-12-29').map((d) => d.dueOn)).toEqual(['2026-11-05', '2026-12-05', '2027-01-05', '2027-02-05', '2027-03-05'])
  })
})

describe('openDaysNear', () => {
  it('offers the pending days close to the income date, nearest first', () => {
    const plan = { id: 'p', active: true, payDays: [day('2026-12-05', true), day('2026-12-20'), day('2027-01-05'), day('2027-02-05')] } as PayPlan
    expect(openDaysNear([plan], '2026-12-29').map((x) => x.day.dueOn)).toEqual(['2027-01-05', '2026-12-20'])
  })
})

describe('lastPayDay', () => {
  it('finds the latest pay day up to today', () => {
    expect(lastPayDay([5, 20], '2026-12-29')).toBe('2026-12-20')
    expect(lastPayDay([31], '2027-03-10')).toBe('2027-02-28')
    expect(lastPayDay([5], '2027-01-03')).toBe('2026-12-05')
  })
})
