import { describe, expect, it } from 'vitest'
import type { FinGoal, LifeGoal } from '../../lib/types'
import { areasInUse, financePace, formatDay, lifePace, lifeProgress, nextStep, orderGoals, pace, stripGoals } from './goalMath'

const life = (o: Partial<LifeGoal>): LifeGoal => ({
  id: 'l', area: 'PERSONAL', areas: ['PERSONAL'], name: 'L', why: null, mode: 'STEPS', parts: { steps: true, number: false, money: false }, money: null, target: null, current: 0, unit: null, deadline: null, completedOn: null,
  image: null, imageFocus: 50, imageVersion: 0, position: 0, steps: [], habits: [], createdOn: '2026-01-01', bonusTokens: 0, bonusXp: 0, ...o,
})
const fin = (o: Partial<FinGoal>): FinGoal => ({ id: 'f', name: 'F', currency: 'BRL', target: 100, saved: 0, deadline: null, completedOn: null, image: null, imageFocus: 50, imageVersion: 0, createdOn: '2026-01-01', habits: [], bonusTokens: 0, bonusXp: 0, ...o })
const step = (id: string, done: boolean) => ({ id, title: id, position: 0, doneOn: done ? '2026-12-01' : null })

describe('goal progress', () => {
  it('counts steps and caps numbers', () => {
    expect(lifeProgress(life({}))).toBe(0)
    expect(lifeProgress(life({ steps: [step('a', true), step('b', false)] }))).toBe(0.5)
    const num = { mode: 'NUMBER' as const, parts: { steps: false, number: true, money: false } }
    expect(lifeProgress(life({ ...num, target: 24, current: 6 }))).toBe(0.25)
    expect(lifeProgress(life({ ...num, target: 24, current: 30 }))).toBe(1)
  })
  it('averages the parts that are on', () => {
    const g = life({ parts: { steps: true, number: false, money: true }, steps: [step('a', true), step('b', true)], money: { goalId: 'm', currency: 'BRL', target: 100, saved: 50, completedOn: null } })
    expect(lifeProgress(g)).toBe(0.75)
    expect(lifePace({ ...g, deadline: '2027-01-01' }, '2026-06-01')).toBeNull()
  })
  it('finds the next open step', () => {
    expect(nextStep(life({ steps: [step('a', true), step('b', false), step('c', false)] }))?.id).toBe('b')
    expect(nextStep(life({ steps: [step('a', true)] }))).toBeNull()
  })
})

describe('order of goals', () => {
  it('puts open first by deadline, then by progress, reached last', () => {
    const money = (saved: number) => ({ parts: { steps: false, number: false, money: true }, money: { goalId: 'm', currency: 'BRL', target: 100, saved, completedOn: null } })
    const out = orderGoals(
      [life({ id: 'done', completedOn: '2026-12-10' }), life({ id: 'late', deadline: '2027-06-01' }), life({ id: 'none-low' }),
        life({ id: 'soon', deadline: '2027-01-01', ...money(0) }), life({ id: 'none-high', ...money(90) })],
    ).map((g) => g.id)
    expect(out).toEqual(['soon', 'late', 'none-high', 'none-low', 'done'])
  })
  it('the Home strip leaves reached goals out and stops at the max', () => {
    const many = Array.from({ length: 9 }, (_, i) => life({ id: `g${i}` }))
    expect(stripGoals([...many, life({ id: 'x', completedOn: '2026-12-01' })], 6)).toHaveLength(6)
    expect(stripGoals([life({ id: 'x', completedOn: '2026-12-01' })])).toHaveLength(0)
    expect(areasInUse([life({ areas: ['HEALTH', 'PERSONAL'] }), life({ areas: ['FINANCIAL'] })])).toEqual(['PERSONAL', 'FINANCIAL', 'HEALTH'])
  })
  it('reads a deadline as a calendar day', () => {
    expect(formatDay('2027-07-01', 'pt-BR')).toContain('2027')
    expect(formatDay('2027-07-01', 'en')).toMatch(/Jul/)
  })
})

describe('pace', () => {
  it('compares the share done with the share of time gone', () => {
    // 100 days, 50 gone: half done is on track, 20% is behind, 80% ahead
    expect(pace(50, 100, '2026-01-01', '2026-04-11', '2026-02-20')?.status).toBe('ON_TRACK')
    expect(pace(20, 100, '2026-01-01', '2026-04-11', '2026-02-20')?.status).toBe('BEHIND')
    expect(pace(80, 100, '2026-01-01', '2026-04-11', '2026-02-20')?.status).toBe('AHEAD')
  })
  it('says what it takes per day and week, counting today', () => {
    const p = pace(0, 100, '2026-01-01', '2026-01-10', '2026-01-01')!
    expect(p.daysLeft).toBe(10)
    expect(p.perDay).toBe(10)
    expect(p.perWeek).toBe(70)
  })
  it('is behind once the deadline has passed and has nothing to say without one or when reached', () => {
    expect(pace(10, 100, '2026-01-01', '2026-01-10', '2026-02-01')?.status).toBe('BEHIND')
    expect(pace(10, 100, '2026-01-01', null, '2026-02-01')).toBeNull()
    expect(pace(100, 100, '2026-01-01', '2026-03-01', '2026-02-01')).toBeNull()
  })
  it('reads each kind of goal', () => {
    const steps = life({ mode: 'STEPS', createdOn: '2026-01-01', deadline: '2026-01-10', steps: [{ id: 'a', title: 'A', position: 0, doneOn: '2026-01-02' }, { id: 'b', title: 'B', position: 1, doneOn: null }] })
    expect(lifePace(steps, '2026-01-06')?.left).toBe(1)
    expect(lifePace({ ...steps, completedOn: '2026-01-05' }, '2026-01-06')).toBeNull()
    expect(financePace(fin({ saved: 40, target: 100, deadline: '2026-01-31', createdOn: '2026-01-01' }), '2026-01-31')?.perDay).toBe(60)
  })
})
