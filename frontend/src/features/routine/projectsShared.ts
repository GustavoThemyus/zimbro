import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { RoutineProject } from '../../lib/types'

export const projectsKey = ['routine', 'projects']
export function useProjects() {
  return useQuery({ queryKey: projectsKey, queryFn: () => api<RoutineProject[]>('/api/routine/projects') })
}
