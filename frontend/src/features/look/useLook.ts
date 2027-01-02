import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../app/AuthContext'
import { api } from '../../lib/api'
import { normalizeShop, useShop } from '../../lib/progress'
import type { Look, ShopState } from '../../lib/types'

/** Saves part of the look (area, background, on/off, palette) and applies it at once. */
export function useLook() {
  const { me, setLook } = useAuth()
  const { data } = useShop()
  const qc = useQueryClient()
  const current: Look = data?.look ?? {
    area: me?.settings.workArea ?? null, background: me?.settings.background ?? null,
    backgroundOn: me?.settings.backgroundOn ?? true, palette: me?.settings.palette ?? null,
  }
  const m = useMutation({
    mutationFn: (patch: Partial<Look>) => api<ShopState>('/api/shop/look', { method: 'PUT', json: { ...current, ...patch } }),
    // optimistic: the background or palette changes at once; an error puts the old look back
    onMutate: (patch) => {
      const before = qc.getQueryData<ShopState>(['shop'])
      const next = { ...current, ...patch }
      setLook(next)
      if (before) qc.setQueryData(['shop'], { ...before, look: next })
      return { before, prev: current }
    },
    onError: (_e, _p, ctx) => { if (ctx) { setLook(ctx.prev); if (ctx.before) qc.setQueryData(['shop'], ctx.before) } },
    onSuccess: (s) => { qc.setQueryData(['shop'], normalizeShop(s)); if (s.look) setLook(s.look) },
  })
  return { look: current, save: (patch: Partial<Look>) => m.mutateAsync(patch), pending: m.isPending }
}
