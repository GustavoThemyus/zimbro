import type { HabitToday, Shift } from '../../lib/types'

export const SHIFTS: Shift[] = ['MORNING', 'AFTERNOON', 'NIGHT']
export type Section = { shift: Shift | null; habits: HabitToday[] }

/**
 * Today's habits in sections: the current part of the day first, then the ones after it (wrapping round),
 * then "any time". Inside a section the user's own order is kept. With no shifts at all, one plain section.
 */
export function sectionsFor(habits: HabitToday[], now: Shift): Section[] {
  if (!habits.some((h) => h.habit.shift)) return [{ shift: null, habits }]
  const start = SHIFTS.indexOf(now)
  const order = [...SHIFTS.slice(start), ...SHIFTS.slice(0, start)]
  const out: Section[] = order.map((s) => ({ shift: s, habits: habits.filter((h) => h.habit.shift === s) }))
  out.push({ shift: null, habits: habits.filter((h) => !h.habit.shift) })
  return out.filter((s) => s.habits.length > 0)
}

/** Moves one item to a new index (used by drag and by the up/down buttons). */
export function move<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const out = list.slice()
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x)
  return out
}
