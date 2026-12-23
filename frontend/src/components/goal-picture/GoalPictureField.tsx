import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsVertical, Images, Trash, UploadSimple } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, ButtonRow, Muted } from '../ui'
import { shrinkImage } from '../../lib/shrinkImage'
import { GoalStrip } from './GoalStrip'
import { PictureGallery } from './PictureGallery'
import { pictureByKey, readyPictureUrl } from './pictures'
import { useGoalPictureUrl, type SavedPicture } from './useGoalPictureUrl'

export interface PictureDraft { image: string | null; focus: number; file: Blob | null; preview: string | null }

/**
 * Picture field of the goal form: choose a photo (shrunk on the device), drag the preview up or down (or use the
 * slider) to choose the part that shows, or remove it. Nothing is sent until the form is saved.
 */
export function GoalPictureField({ saved, value, onChange }: { saved: SavedPicture | null; value: PictureDraft; onChange: (v: PictureDraft) => void }) {
  const { t } = useTranslation()
  const savedUrl = useGoalPictureUrl(saved && value.image === 'custom' && saved.image === 'custom' && !value.file ? saved : null)
  const ready = pictureByKey(value.image)
  const src = value.preview ?? (ready ? readyPictureUrl(ready.key) : value.image === 'custom' ? savedUrl : null)
  const [gallery, setGallery] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const drag = useRef<{ y: number; focus: number; h: number } | null>(null)

  useEffect(() => () => { if (value.preview) URL.revokeObjectURL(value.preview) }, [value.preview])

  const pick = async (f: File | undefined) => {
    if (!f) return
    setError(null); setBusy(true)
    try {
      const blob = await shrinkImage(f)
      onChange({ image: 'custom', focus: 50, file: blob, preview: URL.createObjectURL(blob) })
    } catch { setError(t('picture.error')) } finally { setBusy(false); if (input.current) input.current.value = '' }
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      {src ? (
        <div className="goal-strip-edit"
          onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, focus: value.focus, h: e.currentTarget.clientHeight } }}
          onPointerMove={(e) => {
            const d = drag.current; if (!d) return
            // dragging the picture down shows more of its top, like moving a photo behind a frame
            const next = Math.round(Math.min(100, Math.max(0, d.focus - ((e.clientY - d.y) / d.h) * 100)))
            if (next !== value.focus) onChange({ ...value, focus: next })
          }}
          onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
          <GoalStrip src={src} focus={value.focus} />
          <span className="goal-strip-hint" aria-hidden><ArrowsVertical size={16} weight="bold" />{t('picture.drag')}</span>
        </div>
      ) : (
        <styled.button type="button" onClick={() => setGallery(true)} className="goal-strip-pick edge-dashed" disabled={busy}>
          <Images size={28} weight="light" aria-hidden />
          <span>{busy ? t('picture.working') : t('picture.empty')}</span>
        </styled.button>
      )}
      {src && (
        <styled.label display="flex" flexDirection="column" gap="1" fontSize="13px" color="muted">
          {t('picture.focus')}
          <input type="range" min={0} max={100} value={value.focus} onChange={(e) => onChange({ ...value, focus: Number(e.target.value) })} className="range" />
        </styled.label>
      )}
      {ready && (
        <Muted fontSize="12px">
          {t('picture.credit')} <a href={`https://unsplash.com/photos/${ready.photo}`} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>@{ready.author}</a> · Unsplash
        </Muted>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <ButtonRow>
        <Button variant="outline" size="sm" icon={<UploadSimple size={18} weight="light" aria-hidden />} onClick={() => input.current?.click()} disabled={busy}>{src ? t('picture.change') : t('picture.add')}</Button>
        <Button variant="outline" size="sm" icon={<Images size={18} weight="light" aria-hidden />} onClick={() => setGallery((g) => !g)} aria-expanded={gallery}>{t('picture.ready')}</Button>
        {src && <Button variant="outline" size="sm" icon={<Trash size={18} weight="light" aria-hidden />} onClick={() => onChange({ image: null, focus: 50, file: null, preview: null })}>{t('picture.remove')}</Button>}
      </ButtonRow>
      {gallery && <PictureGallery selected={value.image} initial={ready?.theme} onPick={(key) => { onChange({ image: key, focus: 50, file: null, preview: null }); setGallery(false) }} />}
      {error && <Muted role="alert" color="negative" fontSize="13px">{error}</Muted>}
    </styled.div>
  )
}
