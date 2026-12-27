import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { useShop } from '../../lib/progress'
import type { ShopKind, ShopState } from '../../lib/types'

/** The look first (what changes the whole app), then what shows on the profile, then effects. */
export const KINDS: ShopKind[] = ['BACKGROUND', 'PALETTE', 'ACCENT', 'TITLE', 'FRAME', 'EFFECT']

export type Wear = (p: Partial<{ title: string | null; frame: string | null; effects: boolean }>) => void

export function useWear() {
  const { data } = useShop()
  const qc = useQueryClient()
  const set = (s: ShopState) => { qc.setQueryData(['shop'], s); void qc.invalidateQueries({ queryKey: ['gamification'] }) }
  const equip = useMutation({
    mutationFn: (p: { title: string | null; frame: string | null; effects: boolean }) => api<ShopState>('/api/shop/equip', { method: 'PUT', json: p }),
    onSuccess: set,
  })
  const wear: Wear = (patch) => { if (data) equip.mutate({ title: data.title, frame: data.frame, effects: data.effects, ...patch }) }
  return { set, wear }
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

