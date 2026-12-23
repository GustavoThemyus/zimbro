/** Largest side and size budget for a picture the app stores for the user. */
export const PICTURE_MAX_SIDE = 1200
export const PICTURE_MAX_BYTES = 380 * 1024

/** Width and height that fit `max` on the longest side, never enlarging. */
export function fitWithin(w: number, h: number, max: number): [number, number] {
  const k = Math.min(1, max / Math.max(w, h))
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q))

/**
 * Shrinks a photo on the device before it is sent: at most 1200 px on the longest side, WebP where the browser can
 * write it (JPEG otherwise, as on Safari), lowering quality and then size until it fits the budget. Orientation from
 * the camera is honoured by createImageBitmap.
 */
export async function shrinkImage(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  let side = PICTURE_MAX_SIDE
  try {
    for (let round = 0; round < 4; round++, side = Math.round(side * 0.8)) {
      const [w, h] = fitWithin(bmp.width, bmp.height, side)
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      c.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
      for (const q of [0.82, 0.7, 0.58]) {
        let b = await toBlob(c, 'image/webp', q)
        if (!b || b.type !== 'image/webp') b = await toBlob(c, 'image/jpeg', q)
        if (b && b.size <= PICTURE_MAX_BYTES) return b
      }
    }
  } finally { bmp.close() }
  throw new Error('too_large')
}
