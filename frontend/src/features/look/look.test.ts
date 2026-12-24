import { describe, expect, it } from 'vitest'
import { WORK_AREAS } from '../../lib/types'
import { BACKGROUND_ICONS } from './backgroundIcons'
import { PALETTES, paletteKey } from './palettes'

describe('look', () => {
  it('maps every shop palette code to a palette', () => {
    for (const c of ['PALETTE_STONE', 'PALETTE_PARCHMENT', 'PALETTE_FOREST', 'PALETTE_DEEP_SEA', 'PALETTE_PORPHYRY']) {
      expect(PALETTES[paletteKey(c)!]).toBeDefined()
    }
    expect(paletteKey(null)).toBeNull()
  })
  it('has six icons for every area background and the classic one', () => {
    for (const a of WORK_AREAS) expect(BACKGROUND_ICONS[a === 'OTHER' ? 'BG_CLASSIC' : `BG_${a}`]).toHaveLength(6)
  })
})
