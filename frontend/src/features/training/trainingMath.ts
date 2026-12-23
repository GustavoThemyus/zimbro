/**
 * Whether today reads as a rest day: nothing logged today, and either the weekly goal is already met, or there was
 * a session yesterday and the days left in the week (after today) are still enough to reach the goal.
 * week: Monday-first cells of this week; lastDay: the most recent session day (any week).
 */
export function restToday(week: { day: string; sessions: number; today: boolean }[], weeklyGoal: number, weekDays: number, lastDay: string | null, today: string): boolean {
  const i = week.findIndex((c) => c.today)
  if (i < 0 || week[i].sessions > 0) return false
  if (weekDays >= weeklyGoal) return true
  const y = new Date(`${today}T12:00:00`); y.setDate(y.getDate() - 1)
  const yesterday = y.toLocaleDateString('sv-SE')
  const daysAfterToday = week.length - 1 - i
  return lastDay === yesterday && daysAfterToday >= weeklyGoal - weekDays
}
