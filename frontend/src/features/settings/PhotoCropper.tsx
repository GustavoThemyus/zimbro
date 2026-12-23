import { useCallback, useRef, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Camera } from '@phosphor-icons/react'
import { Button, Muted, Sheet } from '../../components/ui'

const OUT = 256
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = rej
    img.src = src
  })
}

/** Crops to a square and downsizes to 256px WebP (well under the 300 KB server limit). */
export async function cropToBlob(src: string, area: Area): Promise<Blob> {
  const img = await loadImage(src)
  const canvas = document.createElement('canvas')
  canvas.width = OUT
  canvas.height = OUT
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, OUT, OUT)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/webp', 0.85))
}

export function PhotoCropper({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (b: Blob) => Promise<void> }) {
  const { t } = useTranslation()
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const reset = () => { setSrc(null); setZoom(1); setCrop({ x: 0, y: 0 }); setError(null) }
  const close = () => { reset(); onClose() }
  const onComplete = useCallback((_: Area, px: Area) => setArea(px), [])

  function pick(file: File | undefined) {
    if (!file) return
    if (!ALLOWED.includes(file.type) || file.size > 10 * 1024 * 1024) return setError(t('settings.photoInvalid'))
    setError(null)
    const reader = new FileReader()
    reader.onload = () => setSrc(String(reader.result))
    reader.readAsDataURL(file)
  }

  async function save() {
    if (!src || !area) return
    setBusy(true)
    try {
      await onSave(await cropToBlob(src, area))
      close()
    } catch {
      setError(t('settings.photoFail'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={close} title={t('settings.photoTitle')}>
      <input ref={input} type="file" accept={ALLOWED.join(',')} hidden onChange={(e) => pick(e.target.files?.[0])} />
      {!src ? (
        <styled.div display="flex" flexDirection="column" gap="3" alignItems="stretch">
          <Button variant="outline" icon={<Camera size={20} weight="light" aria-hidden />} onClick={() => input.current?.click()}>{t('settings.changePhoto')}</Button>
        </styled.div>
      ) : (
        <styled.div display="flex" flexDirection="column" gap="4">
          <styled.div position="relative" h="280px" borderRadius="card" overflow="hidden" bg="surface.void">
            <Cropper image={src} crop={crop} zoom={zoom} aspect={1} cropShape="round" showGrid={false}
              onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />
          </styled.div>
          <styled.label display="flex" alignItems="center" gap="3" fontSize="sm" color="muted">
            {t('settings.photoZoom')}
            <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ flex: 1, minHeight: 44 }} />
          </styled.label>
          <Button variant="solid" onClick={save} disabled={busy}>{busy ? t('common.saving') : t('common.save')}</Button>
          <Button variant="outline" icon={<Camera size={20} weight="light" aria-hidden />} onClick={() => input.current?.click()}>{t('settings.changePhoto')}</Button>
        </styled.div>
      )}
      {error && <Muted role="alert" color="rose" mt="3">{error}</Muted>}
    </Sheet>
  )
}
