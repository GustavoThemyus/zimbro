import { useMutation, useQueryClient } from '@tanstack/react-query'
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

