import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { ApiError } from './api'

/**
 * Instant writes: the cached screens change in the same frame as the tap, the request goes out in the background,
 * and if it fails every touched cache goes back to how it was and a short notice says so.
 */
type Listener = (message: string) => void
const listeners = new Set<Listener>()
export function onSyncError(l: Listener) { listeners.add(l); return () => { listeners.delete(l) } }
export function reportSyncError(e: unknown) {
  const message = e instanceof ApiError ? e.message : ''
  listeners.forEach((l) => l(message))
}

export interface Patch { key: QueryKey; apply: (old: unknown, key: QueryKey) => unknown }

export async function optimistic<T>(qc: QueryClient, patches: Patch[], call: () => Promise<T>): Promise<T | null> {
  const before: [QueryKey, unknown][] = []
  for (const p of patches) {
    for (const [k, v] of qc.getQueriesData({ queryKey: p.key })) {
      if (v === undefined) continue
      before.push([k, v])
      qc.setQueryData(k, p.apply(v, k))
    }
  }
  try {
    return await call()
  } catch (e) {
    for (const [k, v] of before) qc.setQueryData(k, v)
    reportSyncError(e)
    return null
  }
}

/** Temporary id for something created on screen before the server answers. */
export const tempId = () => `tmp-${Math.random().toString(36).slice(2, 10)}`
export const isTemp = (id: string) => id.startsWith('tmp-')

/** Takes anything with this id out of every cached list under the key, nested lists too, for deletes that show at once. */
export const without = (key: QueryKey, id: string): Patch => ({ key, apply: (old) => strip(old, id) })
function strip(v: unknown, id: string): unknown {
  if (Array.isArray(v)) return v.filter((x) => !(x && typeof x === 'object' && (x as { id?: unknown }).id === id)).map((x) => strip(x, id))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, strip(x, id)]))
  return v
}

/** Changes every cached copy of the item with this id under the key (lists, nested lists, summaries alike). */
export function patchById<T extends { id: string }>(key: QueryKey, id: string, f: (x: T) => Partial<T>): Patch {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') {
      const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
      return (o as { id?: unknown }).id === id ? { ...o, ...f(o as T) } : o
    }
    return v
  }
  return { key, apply: walk }
}
