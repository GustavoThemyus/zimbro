import { describe, expect, it } from 'vitest'
import type { HabitToday } from '../../lib/types'
import { kindsInUse } from './habitKinds'

const h = (kind?: string) => ({ habit: { kind } }) as unknown as HabitToday

describe('kindsInUse', () => {
  it('lists the kinds in use in the form order, a missing kind as OTHER', () => {
    expect(kindsInUse([h('FAITH'), h(), h('HEALTH'), h('FAITH')])).toEqual(['HEALTH', 'FAITH', 'OTHER'])
  })
})
