import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { NutritionDay } from '../../lib/types'

/** Macro colours: data voice, same in every theme. */
export const MACRO_COLOR = { protein: '#d9846a', carbs: '#d4b45c', fat: '#7fa7d9' } as const

export const nutritionKey = (day: string | null) => ['nutrition', day ?? 'today']
/** One day of food (today when no day is given): entries, totals and the target from the body profile. */
export function useNutritionDay(day: string | null = null) {
  return useQuery({ queryKey: nutritionKey(day), queryFn: () => api<NutritionDay>(`/api/nutrition/day${day ? `?day=${day}` : ''}`) })
}
