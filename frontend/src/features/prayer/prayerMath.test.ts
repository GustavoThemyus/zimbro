import { describe, expect, it } from 'vitest'
import { beadState, prayerLines } from './prayerMath'

describe('bead counter', () => {
  it('counts plainly below a rosary size', () => {
    expect(beadState(3, 7)).toMatchObject({ done: 3, decade: null, inDecade: 3, of: 7, complete: false })
    expect(beadState(9, 7)).toMatchObject({ done: 7, complete: true })
  })
  it('goes decade by decade for 50', () => {
    expect(beadState(0, 50)).toMatchObject({ decade: 1, inDecade: 0, of: 10 })
    expect(beadState(13, 50)).toMatchObject({ decade: 2, inDecade: 3 })
    expect(beadState(20, 50)).toMatchObject({ decade: 3, inDecade: 0 })
    expect(beadState(50, 50)).toMatchObject({ decade: 5, inDecade: 10, complete: true })
  })
})

describe('prayer lines', () => {
  it('sets versicle and response apart and keeps blank lines', () => {
    expect(prayerLines('Oremos.\n\nV. Rogai por nós.\nR. Para que sejamos dignos.')).toEqual([
      { kind: 'text', text: 'Oremos.' }, { kind: 'gap', text: '' }, { kind: 'V', text: 'Rogai por nós.' }, { kind: 'R', text: 'Para que sejamos dignos.' },
    ])
  })
})
