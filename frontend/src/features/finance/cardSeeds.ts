/** The card artwork styles and the seed that gives every card its own variation (drawing lives in cardPatterns.tsx). */
export const PATTERNS = [
  { id: 'topo', name: 'Topográfico' },
  { id: 'rosette', name: 'Rosácea' },
  { id: 'blocks', name: 'Blocos em relevo' },
  { id: 'facets', name: 'Facetas' },
  { id: 'brushed', name: 'Metal escovado' },
  { id: 'halftone', name: 'Pontilhado' },
  { id: 'arcs', name: 'Arcos deslocados' },
  { id: 'mesh', name: 'Malha' },
  { id: 'monogram', name: 'Monograma' },
  { id: 'plain', name: 'Liso' },
] as const

export type PatternId = (typeof PATTERNS)[number]['id']

/** A stable number from any string (FNV-1a). */
export function seedOf(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/** Small deterministic random generator (mulberry32): same seed, same sequence. */
export function rng(seed: number) {
  let a = seed || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

