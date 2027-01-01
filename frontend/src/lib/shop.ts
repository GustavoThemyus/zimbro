import type { Rarity, ShopItem, ShopKind, ShopState } from './types'

const SHOP_KINDS: readonly ShopKind[] = ['TITLE', 'FRAME', 'ACCENT', 'EFFECT', 'BACKGROUND', 'PALETTE']
const RARITIES: readonly Rarity[] = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY']

/**
 * The shop as the screens expect it, whatever API build answered: an older or newer server may leave out a field
 * (effectsOff came with V34) or send an item of a kind this app doesn't draw. Missing lists become empty, items of an
 * unknown kind are skipped and an unknown rarity reads as common, so one odd field never takes the page down.
 */
export function normalizeShop(raw: ShopState): ShopState {
  const items: ShopItem[] = (Array.isArray(raw?.items) ? raw.items : [])
    .filter((i) => i && typeof i.code === 'string' && SHOP_KINDS.includes(i.kind))
    .map((i) => (RARITIES.includes(i.rarity) ? i : { ...i, rarity: 'COMMON' }))
  return { ...raw, tokens: raw?.tokens ?? 0, rankIndex: raw?.rankIndex ?? 0, effects: raw?.effects ?? true, effectsOff: Array.isArray(raw?.effectsOff) ? raw.effectsOff : [], items }
}

/** An owned effect plays unless it was switched off on its own (or with the old all-off switch). */
export const effectOn = (s: ShopState | undefined, code: string) => !!s && s.effects && !(s.effectsOff ?? []).includes(code) && s.items.some((i) => i.code === code && i.owned)
