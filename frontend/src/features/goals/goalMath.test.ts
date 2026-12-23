import { describe, expect, it } from 'vitest'
import type { FinGoal, LifeGoal } from '../../lib/types'
import { formatDay, lifeProgress, nextStep, orderGoals, stripGoals } from './goalMath'

const life = (o: Partial<LifeGoal>): LifeGoal => ({
  id: 'l', area: 'PERSONAL', name: 'L', why: null, mode: 'STEPS', target: null, current: 0, unit: null, deadline: null, completedOn: null,
  image: null, imageFocus: 50, imageVersion: 0, position: 0, steps: [], habits: [], ...o,
})
const fin = (o: Partial<FinGoal>): FinGoal => ({ id: 'f', name: 'F', currency: 'BRL', target: 100, saved: 0, deadline: null, completedOn: null, image: null, imageFocus: 50, imageVersion: 0, ...o })
const step = (id: string, done: boolean) => ({ id, title: id, position: 0, doneOn: done ? '2026-12-01' : null })

describe('goal progress', () => {
  it('counts steps and caps numbers', () => {
    expect(lifeProgress(life({}))).toBe(0)
    expect(lifeProgress(life({ steps: [step('a', true), step('b', false)] }))).toBe(0.5)
    expect(lifeProgress(life({ mode: 'NUMBER', target: 24, current: 6 }))).toBe(0.25)
    expect(lifeProgress(life({ mode: 'NUMBER', target: 24, current: 30 }))).toBe(1)
  })
  it('finds the next open step', () => {
    expect(nextStep(life({ steps: [step('a', true), step('b', false), step('c', false)] }))?.id).toBe('b')
    expect(nextStep(life({ steps: [step('a', true)] }))).toBeNull()
  })
})

describe('order of goals', () => {
  it('puts open first by deadline, then by progress, reached last', () => {
    const out = orderGoals(
      [life({ id: 'done', completedOn: '2026-12-10' }), life({ id: 'late', deadline: '2027-06-01' }), life({ id: 'none-low' })],
      [fin({ id: 'soon', deadline: '2027-01-01' }), fin({ id: 'none-high', saved: 90 })],
    ).map((x) => x.goal.id)
    expect(out).toEqual(['soon', 'late', 'none-high', 'none-low', 'done'])
  })
  it('the Home strip leaves reached goals out and stops at the max', () => {
    const many = Array.from({ length: 9 }, (_, i) => life({ id: `g${i}` }))
    expect(stripGoals([...many, life({ id: 'x', completedOn: '2026-12-01' })], [], 6)).toHaveLength(6)
    expect(stripGoals([life({ id: 'x', completedOn: '2026-12-01' })], [])).toHaveLength(0)
  })
  it('reads a deadline as a calendar day', () => {
    expect(formatDay('2027-07-01', 'pt-BR')).toContain('2027')
    expect(formatDay('2027-07-01', 'en')).toMatch(/Jul/)
  })
})
