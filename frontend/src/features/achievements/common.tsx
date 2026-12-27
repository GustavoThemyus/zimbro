import { Barbell, HandFist, ListChecks, Medal, Wallet, type Icon } from '@phosphor-icons/react'
import type { AchModule } from '../../lib/types'

export const MODULE_ICON: Record<AchModule, Icon> = { ROUTINE: ListChecks, FINANCE: Wallet, TRAINING: Barbell, BJJ: HandFist, SYSTEM: Medal }
export const MODULE_COLOR: Record<AchModule, string> = {
  ROUTINE: 'var(--colors-gray-12)', FINANCE: 'var(--mod-finance)', TRAINING: 'var(--mod-training)', BJJ: 'var(--mod-bjj)', SYSTEM: 'var(--accent)',
}
/** Bronze, silver, gold: muted metals that read on dark and light. */
export const TIER_COLOR = ['', '#c0834a', '#a9b0b8', '#d9ae3f'] as const

/** Achievements whose thresholds are names, not counts. */
export const NAMED: Partial<Record<string, (n: number, t: (k: string) => string) => string>> = {
  BELT: (n, t) => t(`training.belts.${['WHITE', 'BLUE', 'PURPLE', 'BROWN', 'BLACK'][n] ?? 'WHITE'}`),
  RANK: (n, t) => t(`ranks.r${n}`),
}

/** A tier on the bronze(1)/silver(2)/gold(3) scale: the last tier of any achievement is gold. */
export const medalOf = (tier: number, tiers: number) => (tier <= 0 ? 0 : tier + (3 - tiers)) as 0 | 1 | 2 | 3
