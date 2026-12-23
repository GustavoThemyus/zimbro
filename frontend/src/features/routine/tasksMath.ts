import type { RoutineTask } from '../../lib/types'

/** Board columns: not started, in progress (started, not done), done. */
export type Stage = 'todo' | 'doing' | 'done'
export const STAGES: Stage[] = ['todo', 'doing', 'done']

export const stageOf = (x: RoutineTask): Stage => (x.doneOn ? 'done' : x.startedOn ? 'doing' : 'todo')

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const at = (day: string) => new Date(`${day}T12:00:00`)

/** The seven days (Monday first) of the week `offset` weeks away from the one holding `today`. */
export function weekOf(today: string, offset = 0): string[] {
  const d = at(today)
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7)
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(monday); x.setDate(monday.getDate() + i); return iso(x) })
}

/** Open tasks due on each day of the strip (done ones do not need a dot). */
export function dueCounts(tasks: RoutineTask[], days: string[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]))
  for (const x of tasks) if (!x.doneOn && x.dueOn && x.dueOn in out) out[x.dueOn]++
  return out
}
