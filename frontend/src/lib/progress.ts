import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { normalizeShop } from './shop'
import type { AchievementItem, RewardsState, ShopState } from './types'

export { normalizeShop }

export const useAchievements = () => useQuery({ queryKey: ['achievements'], queryFn: () => api<AchievementItem[]>('/api/achievements') })
export const useShop = () => useQuery({ queryKey: ['shop'], queryFn: async () => normalizeShop(await api<ShopState>('/api/shop')), staleTime: 60_000 })
export const useRewards = () => useQuery({ queryKey: ['rewards'], queryFn: () => api<RewardsState>('/api/rewards') })
