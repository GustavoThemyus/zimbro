import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { Habit, LifeGoal } from '../../lib/types'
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
