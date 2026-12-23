import { describe, expect, it } from 'vitest'
import type { HabitToday, Shift } from '../../lib/types'
import { move, sectionsFor } from './shifts'

const h = (name: string, shift: Shift | null) => ({ habit: { id: name, name, shift } }) as unknown as HabitToday
const names = (s: ReturnType<typeof sectionsFor>) => s.map((x) => `${x.shift ?? 'ANY'}:${x.habits.map((y) => y.habit.name).join(',')}`)

describe('sectionsFor', () => {
  it('keeps a single plain list when no habit has a shift', () => {
    expect(names(sectionsFor([h('a', null), h('b', null)], 'NIGHT'))).toEqual(['ANY:a,b'])
  })
  it('puts the current shift first, wraps round, and any-time last, keeping the user order', () => {
    const list = [h('pray', 'MORNING'), h('read', 'NIGHT'), h('walk', null), h('gym', 'AFTERNOON'), h('journal', 'NIGHT')]
    expect(names(sectionsFor(list, 'AFTERNOON'))).toEqual(['AFTERNOON:gym', 'NIGHT:read,journal', 'MORNING:pray', 'ANY:walk'])
    expect(names(sectionsFor(list, 'MORNING'))[0]).toBe('MORNING:pray')
  })
  it('leaves out empty sections', () => {
    expect(names(sectionsFor([h('pray', 'MORNING')], 'NIGHT'))).toEqual(['MORNING:pray'])
  })
})

describe('move', () => {
  it('moves an item and ignores out-of-range moves', () => {
    expect(move(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(move(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(move(['a', 'b'], 1, 2)).toEqual(['a', 'b'])
  })
})
