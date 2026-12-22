import { BookOpen, Barbell, Brain, Coffee, CheckCircle, Drop, Heart, Leaf, MoonStars, MusicNotes, PencilSimple, PersonSimpleRun, Sun, type Icon } from '@phosphor-icons/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { RoutineOverview } from '../../lib/types'

export const HABIT_ICONS: Record<string, Icon> = {
  'check-circle': CheckCircle, book: BookOpen, barbell: Barbell, drop: Drop, moon: MoonStars, brain: Brain, run: PersonSimpleRun,
  coffee: Coffee, heart: Heart, pencil: PencilSimple, music: MusicNotes, leaf: Leaf, sun: Sun,
}
export const habitIcon = (name: string): Icon => HABIT_ICONS[name] ?? CheckCircle

export const useOverview = () => useQuery({ queryKey: ['routine', 'overview'], queryFn: () => api<RoutineOverview>('/api/routine/overview') })

/** Everything routine changes, plus levels and tokens. */
export function useRefresh() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ['routine'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['closing'] })])
}

/** Weekday mask, Monday first. */
export const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
