import type { PrayerKind } from '../../lib/types'

/** One prayer in the optional traditional pack; the key keeps it from being added twice. */
export interface PackItem { key: string; kind: PrayerKind; name: string; purpose: string; description: string; body: string; beads: number; days: number }

export const loadPack = async (lang: string): Promise<PackItem[]> =>
  lang.startsWith('pt') ? (await import('./pack.pt')).PACK_PT : (await import('./pack.en')).PACK_EN
