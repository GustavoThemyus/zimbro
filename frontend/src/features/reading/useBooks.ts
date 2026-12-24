import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { Shelf } from '../../lib/types'
import { loadLibrary } from './libraryTypes'

/** Under 'routine' so the routine's refresh also reloads it. */
export const BOOKS_KEY = ['routine', 'books']
export const useBooks = () => useQuery({ queryKey: BOOKS_KEY, queryFn: () => api<Shelf>('/api/books') })
export const useLibrary = () => useQuery({ queryKey: ['library'], queryFn: loadLibrary, staleTime: Infinity })
