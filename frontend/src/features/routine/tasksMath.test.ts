import { describe, expect, it } from 'vitest'
import type { RoutineTask } from '../../lib/types'
import { dueCounts, stageOf, weekOf } from './tasksMath'

const task = (o: Partial<RoutineTask>): RoutineTask => ({ id: 'x', title: 'T', notes: '', priority: 'NORMAL', dueOn: null, doneOn: null, overdue: false, startedOn: null, projectId: null, ...o })

describe('tasks board', () => {
  it('puts each task in its column', () => {
    expect(stageOf(task({}))).toBe('todo')
    expect(stageOf(task({ startedOn: '2026-12-20' }))).toBe('doing')
    expect(stageOf(task({ startedOn: '2026-12-20', doneOn: '2026-12-21' }))).toBe('done')
  })
  it('builds Monday-first weeks around today', () => {
    expect(weekOf('2026-12-23')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
    expect(weekOf('2026-12-27')[0]).toBe('2026-12-21')
    expect(weekOf('2026-12-23', 1)[0]).toBe('2026-12-28')
    expect(weekOf('2027-01-01', -1)[6]).toBe('2026-12-27')
  })
  it('counts open tasks due each day', () => {
    const days = weekOf('2026-12-23')
    const c = dueCounts([task({ dueOn: '2026-12-23' }), task({ dueOn: '2026-12-23', doneOn: '2026-12-22' }), task({ dueOn: '2026-12-25' }), task({ dueOn: '2027-01-05' })], days)
    expect(c['2026-12-23']).toBe(1)
    expect(c['2026-12-25']).toBe(1)
    expect(Object.values(c).reduce((a, b) => a + b, 0)).toBe(2)
  })
})
