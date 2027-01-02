import { dehydrate, hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query'

/**
 * Instant open: the last screens' data is kept on the device and shown at once on the next visit, while the real
 * requests refresh it behind. Cleared on sign-out. Blob URLs (pictures, logos) die with the page, so they stay out.
 */
const KEY = 'zimbro.cache.v1'
const ME_KEY = 'zimbro.me.v1'
const MAX_AGE = 3 * 24 * 60 * 60_000
const MAX_SIZE = 2_500_000
const SKIP = new Set(['goal-image', 'sub-logo'])

export function restoreCache(qc: QueryClient) {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return
    const saved = JSON.parse(raw) as { at: number; state: DehydratedState }
    if (Date.now() - saved.at > MAX_AGE) return localStorage.removeItem(KEY)
    hydrate(qc, saved.state)
  } catch { localStorage.removeItem(KEY) }
}

export function keepCache(qc: QueryClient) {
  let timer: ReturnType<typeof setTimeout> | null = null
  const save = () => {
    timer = null
    try {
      const state = dehydrate(qc, { shouldDehydrateQuery: (q) => q.state.status === 'success' && !SKIP.has(String(q.queryKey[0])) })
      const raw = JSON.stringify({ at: Date.now(), state })
      if (raw.length < MAX_SIZE) localStorage.setItem(KEY, raw)
    } catch { /* full storage: the app just opens the slow way */ }
  }
  // writes are batched: a burst of updates saves once, a second later (and right away when the app goes to the background)
  qc.getQueryCache().subscribe((e) => { if (e.type === 'updated' && !timer) timer = setTimeout(save, 1000) })
  addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save() })
}

export const cachedMe = <T,>(): T | null => { try { const r = localStorage.getItem(ME_KEY); return r ? (JSON.parse(r) as T) : null } catch { return null } }
export const saveMe = (me: unknown) => { try { localStorage.setItem(ME_KEY, JSON.stringify(me)) } catch { /* ignore */ } }
export const forgetCache = () => { localStorage.removeItem(KEY); localStorage.removeItem(ME_KEY) }
