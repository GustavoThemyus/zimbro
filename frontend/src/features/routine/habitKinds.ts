import type { HabitKind, HabitToday } from '../../lib/types'

/** Areas of life a habit can belong to, in the order the form shows them (OTHER last). */
export const HABIT_KINDS: HabitKind[] = ['HEALTH', 'MIND', 'STUDY', 'WORK', 'FAITH', 'HOME', 'SOCIAL', 'FINANCE', 'OTHER']

export const kindOf = (h: HabitToday): HabitKind => h.habit.kind ?? 'OTHER'

/** The kinds in use among these habits, in the form's order; the filter only shows when there are two or more. */
export const kindsInUse = (hs: HabitToday[]): HabitKind[] => HABIT_KINDS.filter((k) => hs.some((h) => kindOf(h) === k))
