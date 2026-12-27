import { describe, expect, it, vi } from 'vitest'

vi.mock('./api', () => ({ ApiError: class extends Error {} }))
import { patchById, without } from './optimistic'

const summary = { total: 10, accounts: [{ id: 'a', balance: 5 }, { id: 'b', balance: 5 }], goals: [{ id: 'g', saved: 1, habits: [{ id: 'h' }] }] }

describe('instant cache edits', () => {
  it('without takes the item out of every nested list, keeping the rest', () => {
    const r = without(['fin'], 'a').apply(summary, ['fin']) as typeof summary
    expect(r.accounts.map((x) => x.id)).toEqual(['b'])
    expect(r.goals[0].habits).toEqual([{ id: 'h' }])
    expect(r.total).toBe(10)
    expect(summary.accounts).toHaveLength(2) // the cached original is untouched, so a failure can put it back
  })
  it('patchById changes only the matching item, wherever it sits', () => {
    const r = patchById<{ id: string; saved: number }>(['fin'], 'g', (g) => ({ saved: g.saved + 4 })).apply(summary, ['fin']) as typeof summary
    expect(r.goals[0].saved).toBe(5)
    expect(r.accounts[0].balance).toBe(5)
    expect(summary.goals[0].saved).toBe(1)
  })
  it('patchById works on a bare list too', () => {
    const r = patchById<{ id: string; balance: number }>(['x'], 'b', () => ({ balance: 0 })).apply(summary.accounts, ['x'])
    expect(r).toEqual([{ id: 'a', balance: 5 }, { id: 'b', balance: 0 }])
  })
})
