import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { PrayerCollection } from '../../lib/types'

/** Under 'routine' so the routine's refresh also reloads it. */
export const PRAYERS_KEY = ['routine', 'prayers']
export const usePrayers = () => useQuery({ queryKey: PRAYERS_KEY, queryFn: () => api<PrayerCollection>('/api/prayers') })
