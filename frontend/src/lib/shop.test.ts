import { describe, expect, it } from 'vitest'
import { effectOn, normalizeShop } from './shop'
import type { ShopItem, ShopState } from './types'

const item = (code: string, kind: string, extra: Partial<ShopItem> = {}) =>
  ({ code, kind, rarity: 'RARE', price: 10, owned: true, free: false, unlocked: true, minRank: null, achievement: null, achievementTier: 0, ...extra }) as ShopItem

describe('normalizeShop', () => {
  // an API build from before V34 sends no effectsOff: effectOn used to throw on it and blank the whole shop
  it('fills a missing effectsOff so effectOn no longer throws', () => {
    const old = { tokens: 5, rankIndex: 1, title: null, frame: null, effects: true, look: null, items: [item('EFFECT_CONFETTI', 'EFFECT')] } as unknown as ShopState
    expect(() => effectOn(old, 'EFFECT_CONFETTI')).not.toThrow()
    const s = normalizeShop(old)
    expect(s.effectsOff).toEqual([])
    expect(effectOn(s, 'EFFECT_CONFETTI')).toBe(true)
    expect(normalizeShop({ ...old, effectsOff: null } as unknown as ShopState).effectsOff).toEqual([])
  })
  it('skips items of an unknown kind and reads an unknown rarity as common', () => {
    const s = normalizeShop({ tokens: 0, rankIndex: 0, title: null, frame: null, effects: true, effectsOff: [], look: null,
      items: [item('BADGE_X', 'BADGE'), item('TITLE_NEW', 'TITLE', { rarity: 'MYTHIC' as ShopItem['rarity'] }), item('PALETTE_NEW', 'PALETTE')] } as unknown as ShopState)
    expect(s.items.map((i) => i.code)).toEqual(['TITLE_NEW', 'PALETTE_NEW'])
    expect(s.items[0].rarity).toBe('COMMON')
  })
  it('tolerates a missing items list', () => {
    expect(normalizeShop({ tokens: 1 } as unknown as ShopState).items).toEqual([])
  })
})
