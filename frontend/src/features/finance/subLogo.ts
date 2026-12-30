import { useQuery } from '@tanstack/react-query'
import { fetchBlob } from '../../lib/api'

/** The user's own subscription logo, from the API (with auth); null while loading or when there is none. */
export function useSubLogoUrl(id: string | null | undefined, version: number | undefined) {
  const { data } = useQuery({
    queryKey: ['sub-logo', id, version],
    enabled: !!id && !!version,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const b = await fetchBlob(`/api/finance/recurrences/${id}/logo?v=${version}`)
      return b ? URL.createObjectURL(b) : null
    },
  })
  return id && version ? data ?? null : null
}

/** A picked file cut to a centred square of 256 px, as WebP (JPEG where the browser can't), small enough to store. */
export async function squareLogo(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const side = Math.min(bmp.width, bmp.height)
  const c = document.createElement('canvas')
  c.width = c.height = 256
  c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256)
  bmp.close()
  const to = (type: string) => new Promise<Blob | null>((res) => c.toBlob(res, type, 0.88))
  const webp = await to('image/webp')
  return webp && webp.type === 'image/webp' ? webp : (await to('image/jpeg'))!
}
