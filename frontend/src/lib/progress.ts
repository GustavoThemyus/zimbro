import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { AchievementItem, RewardsState, ShopState } from './types'

export const useAchievements = () => useQuery({ queryKey: ['achievements'], queryFn: () => api<AchievementItem[]>('/api/achievements') })
export const useShop = () => useQuery({ queryKey: ['shop'], queryFn: () => api<ShopState>('/api/shop'), staleTime: 60_000 })
export const useRewards = () => useQuery({ queryKey: ['rewards'], queryFn: () => api<RewardsState>('/api/rewards') })
