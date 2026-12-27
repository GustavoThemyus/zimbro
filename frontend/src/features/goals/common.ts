import { useQuery, useQueryClient } from '@tanstack/react-query'
import { optimistic } from '../../lib/optimistic'
import { api } from '../../lib/api'
import type { GoalChange, Habit, LifeGoal, LifeGoalStep } from '../../lib/types'
import type { Patch } from '../../lib/optimistic'
import type { SavedPicture } from '../../components/goal-picture'

export const useLifeGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => api<LifeGoal[]>('/api/goals') })
export const useHabitList = () => useQuery({ queryKey: ['routine', 'habits'], queryFn: () => api<Habit[]>('/api/routine/habits') })

/** Goals change levels and tokens too; financial goals live under ['fin']. */
export function useGoalsRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['goals'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['achievements'] })])
}

/** Where a life goal's own picture lives in the API. */
export const lifePicture = (g: LifeGoal): SavedPicture => ({ image: g.image, imageVersion: g.imageVersion, path: `/api/goals/${g.id}/image` })

/** One life goal changed in the cached list, for instant ticks and edits; the server's answer replaces it right after. */
export const goalPatch = (id: string, f: (g: LifeGoal) => Partial<LifeGoal>): Patch => ({
  key: ['goals'], apply: (old) => (old as LifeGoal[]).map((g) => (g.id === id ? { ...g, ...f(g) } : g)),
})
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const tickStep = (steps: LifeGoalStep[], sid: string, done: boolean) => steps.map((x) => (x.id === sid ? { ...x, doneOn: done ? today() : null } : x))

/** Ticking a step or moving the number from a goal card (Goals page, Home): the card changes at once, the reward follows. */
export function useGoalAct(show: (c: GoalChange) => void) {
  const qc = useQueryClient()
  const refresh = useGoalsRefresh()
  const act = async (id: string, change: (g: LifeGoal) => Partial<LifeGoal>, f: () => Promise<GoalChange>) => {
    const r = await optimistic(qc, [goalPatch(id, change)], f)
    if (r) { show(r); await refresh() }
  }
  return {
    check: (g: LifeGoal, sid: string, done: boolean) => act(g.id, (x) => ({ steps: tickStep(x.steps, sid, done) }), () => api<GoalChange>(`/api/goals/steps/${sid}/check`, { method: 'POST', json: { done } })),
    number: (g: LifeGoal, v: number) => act(g.id, () => ({ current: v }), () => api<GoalChange>(`/api/goals/${g.id}/progress`, { method: 'PUT', json: { current: v } })),
  }
}
