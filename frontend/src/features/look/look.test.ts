import { describe, expect, it } from 'vitest'
import { WORK_AREAS } from '../../lib/types'
import { PALETTES, paletteKey } from './palettes'
import { ART_CREDITS, SCENES } from './scenes'

describe('look', () => {
  it('maps every shop palette code to a palette', () => {
    for (const c of ['PALETTE_STONE', 'PALETTE_PARCHMENT', 'PALETTE_FOREST', 'PALETTE_DEEP_SEA', 'PALETTE_PORPHYRY']) {
      expect(PALETTES[paletteKey(c)!]).toBeDefined()
    }
    expect(paletteKey(null)).toBeNull()
  })
  it('has a scene of one to three drawings for every area, the classic one and the two figures', () => {
    const codes = [...WORK_AREAS.map((a) => (a === 'OTHER' ? 'BG_CLASSIC' : `BG_${a}`)), 'BG_ATLAS', 'BG_DISCOBOLUS', 'BG_CREATION']
    for (const c of codes) {
      expect(SCENES[c]?.length, c).toBeGreaterThanOrEqual(1)
      expect(SCENES[c].length, c).toBeLessThanOrEqual(3)
    }
  })
  it('credits every engraving with a free licence', () => {
    const used = Object.values(SCENES).flat().map((p) => p.src).filter((s) => s.startsWith('/bg/')).map((s) => s.slice(4, -5))
    for (const k of used) expect(['Public domain', 'CC0']).toContain(ART_CREDITS[k]?.licence)
  })
})
