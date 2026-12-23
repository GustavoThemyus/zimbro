import { useQuery } from '@tanstack/react-query'
import { fetchBlob } from '../../lib/api'
import { readyPictureUrl } from './pictures'

/** What a goal knows about its picture, whatever kind of goal it is. `path` is the API address of its own upload. */
export interface SavedPicture { image: string | null; imageVersion: number; path: string }

/** Address of a goal's picture: a ready-made one ships with the app, the user's own comes from the API (with auth). */
export function useGoalPictureUrl(pic: SavedPicture | null): string | null {
  const custom = pic?.image === 'custom'
  const { data } = useQuery({
    queryKey: ['goal-image', pic?.path, pic?.imageVersion],
    enabled: custom,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const b = await fetchBlob(`${pic!.path}?v=${pic!.imageVersion}`)
      return b ? URL.createObjectURL(b) : null
    },
  })
  if (!pic?.image) return null
  return custom ? data ?? null : readyPictureUrl(pic.image)
}
