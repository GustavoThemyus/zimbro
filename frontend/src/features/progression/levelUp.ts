/** Pure rules for what to celebrate. Kept free of React so it is easy to test. */
export const MAX_LEVEL = 200
export const MAX_RANK = 20

/** One rank every 10 levels: 1-9 -> 0, 10-19 -> 1 ... 200 -> 20. */
export const rankIndex = (level: number) => Math.min(MAX_RANK, Math.max(0, Math.floor(level / 10)))

export type Celebration =
  | { kind: 'none' }
  | { kind: 'toast'; level: number }
  | { kind: 'rank'; level: number; rank: number }

/**
 * `celebrated` is the highest level the user was already congratulated for (never goes down).
 * Several levels at once collapse into one celebration for the highest level; a rank screen wins over a toast
 * when a multiple of 10 was crossed. A level lost to a penalty and regained is never celebrated again.
 */
export function celebrationFor(level: number, celebrated: number): Celebration {
  if (celebrated <= 0 || level <= celebrated) return { kind: 'none' }
  const rank = rankIndex(level)
  if (rank > rankIndex(celebrated)) return { kind: 'rank', level, rank }
  return { kind: 'toast', level }
}
