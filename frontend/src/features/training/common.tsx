import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { TrExercise, TrOverview, TrRoutine } from '../../lib/types'

export const useOverview = () => useQuery({ queryKey: ['training', 'overview'], queryFn: () => api<TrOverview>('/api/training/overview') })
export const useRoutines = () => useQuery({ queryKey: ['training', 'routines'], queryFn: () => api<TrRoutine[]>('/api/training/routines') })
export const useExercises = () => useQuery({ queryKey: ['training', 'exercises'], queryFn: () => api<TrExercise[]>('/api/training/exercises') })

export function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['training'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['closing'] })])
}

/** "80", "82,5" and "82.5" all work; null when not a number. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
export const todayIso = () => new Date().toLocaleDateString('sv-SE')
export const shiftDay = (iso: string, delta: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + delta); return d.toLocaleDateString('sv-SE') }
