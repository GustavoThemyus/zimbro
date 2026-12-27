import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { useShop } from '../../lib/progress'
import type { Rarity, ShopItem, ShopKind, ShopState } from '../../lib/types'

/** The look first (what changes the whole app), then what shows on the profile, then effects. */
export const KINDS: ShopKind[] = ['BACKGROUND', 'PALETTE', 'ACCENT', 'TITLE', 'FRAME', 'EFFECT']

export type Wear = (p: Partial<{ title: string | null; frame: string | null; effects: boolean; effectsOff: string[] }>) => void
/** An owned effect plays unless it was switched off on its own (or with the old all-off switch). */
export const effectOn = (s: ShopState | undefined, code: string) => !!s && s.effects && !s.effectsOff.includes(code) && s.items.some((i) => i.code === code && i.owned)

export function useWear() {
  const { data } = useShop()
  const qc = useQueryClient()
  const set = (s: ShopState) => { qc.setQueryData(['shop'], s); void qc.invalidateQueries({ queryKey: ['gamification'] }) }
  const equip = useMutation({
    mutationFn: (p: { title: string | null; frame: string | null; effects: boolean; effectsOff: string[] }) => api<ShopState>('/api/shop/equip', { method: 'PUT', json: p }),
    onSuccess: set,
  })
  const wear: Wear = (patch) => { if (data) equip.mutate({ title: data.title, frame: data.frame, effects: true, effectsOff: data.effects ? data.effectsOff : data.items.filter((i) => i.kind === 'EFFECT').map((i) => i.code), ...patch }) }
  return { set, wear }
}


export const SORTS = ['default', 'rarity', 'name', 'priceAsc', 'priceDesc'] as const
export type ShopSort = (typeof SORTS)[number]
const RARITY: Record<Rarity, number> = { COMMON: 0, RARE: 1, EPIC: 2, LEGENDARY: 3 }

/** The order picked in ?ordem= (kept in the address like the category, so it survives switching tabs). */
export function useShopSort() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('ordem')
  const sort: ShopSort = (SORTS as readonly string[]).includes(raw ?? '') ? raw as ShopSort : 'default'
  const setSort = (s: ShopSort) => setParams((p) => { const n = new URLSearchParams(p); if (s === 'default') n.delete('ordem'); else n.set('ordem', s); return n }, { replace: true })
  return { sort, setSort }
}

/** Items in the chosen order inside every category; ties keep the catalogue order. */
export function sortItems(items: ShopItem[], sort: ShopSort, nameOf: (i: ShopItem) => string, lang: string): ShopItem[] {
  if (sort === 'default') return items
  const by = (a: ShopItem, b: ShopItem) =>
    sort === 'rarity' ? RARITY[b.rarity] - RARITY[a.rarity] || a.price - b.price
      : sort === 'name' ? nameOf(a).localeCompare(nameOf(b), lang, { sensitivity: 'base' })
      : sort === 'priceAsc' ? a.price - b.price
      : b.price - a.price
  return [...items].sort(by)
}

export type Cat = ShopKind | 'ALL'

/** The kind picked in ?cat= (shared by the shop and the inventory, so a link can open straight on accents). */
export function useKindFilter() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('cat')
  const cat: Cat = raw && (KINDS as string[]).includes(raw) ? (raw as ShopKind) : 'ALL'
  const setCat = (c: Cat) => setParams((p) => { const n = new URLSearchParams(p); if (c === 'ALL') n.delete('cat'); else n.set('cat', c); return n }, { replace: true })
  return { cat, setCat, kinds: cat === 'ALL' ? KINDS : [cat] }
}

