import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowsVertical, Images, Trash, UploadSimple } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, ButtonRow, Muted } from '../../components/ui'
import { fetchBlob } from '../../lib/api'
import { shrinkImage } from '../../lib/shrinkImage'
import type { FinGoal } from '../../lib/types'
import { GOAL_PICTURES, GOAL_THEMES, pictureByKey, type GoalTheme } from './goalPictures'

/** Address of a goal's picture: a ready-made one ships with the app, the user's own comes from the API (with auth). */
export function useGoalPictureUrl(goal: Pick<FinGoal, 'id' | 'image' | 'imageVersion'> | null): string | null {
  const custom = goal?.image === 'custom'
  const { data } = useQuery({
    queryKey: ['goal-image', goal?.id, goal?.imageVersion],
    enabled: custom,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      const b = await fetchBlob(`/api/finance/goals/${goal!.id}/image?v=${goal!.imageVersion}`)
      return b ? URL.createObjectURL(b) : null
    },
  })
  if (!goal?.image) return null
  return custom ? data ?? null : `/goals/${goal.image}.webp`
}

/**
 * The 16:9 strip on top of a goal card: the picture cropped at `focus` (0 top … 100 bottom), a vignette that fades
 * its lower third into the card, and the goal's title written over it.
 */
export function GoalStrip({ src, focus, children, top }: { src: string | null; focus: number; children?: ReactNode; top?: ReactNode }) {
  return (
    <div className="goal-strip">
      {src ? <img src={src} alt="" style={{ objectPosition: `50% ${focus}%` }} draggable={false} /> : <span className="goal-strip-empty" />}
      <span className="goal-strip-vignette" aria-hidden />
      {top && <div className="goal-strip-top">{top}</div>}
      {children && <div className="goal-strip-title">{children}</div>}
    </div>
  )
}

export interface PictureDraft { image: string | null; focus: number; file: Blob | null; preview: string | null }

/**
 * Picture field of the goal form: choose a photo (shrunk on the device), drag the preview up or down (or use the
 * slider) to choose the part that shows, or remove it. Nothing is sent until the form is saved.
 */
export function GoalPictureField({ goal, value, onChange }: { goal: FinGoal | null; value: PictureDraft; onChange: (v: PictureDraft) => void }) {
  const { t } = useTranslation()
  const savedUrl = useGoalPictureUrl(goal && value.image === 'custom' && goal.image === 'custom' && !value.file ? goal : null)
  const ready = pictureByKey(value.image)
  const src = value.preview ?? (ready ? `/goals/${ready.key}.webp` : value.image === 'custom' ? savedUrl : null)
  const [gallery, setGallery] = useState(false)
  const [theme, setTheme] = useState<GoalTheme>(ready?.theme ?? GOAL_THEMES[0])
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
    } catch { setError(t('finance.picture.error')) } finally { setBusy(false); if (input.current) input.current.value = '' }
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
          <span className="goal-strip-hint" aria-hidden><ArrowsVertical size={16} weight="bold" />{t('finance.picture.drag')}</span>
        </div>
      ) : (
        <styled.button type="button" onClick={() => setGallery(true)} className="goal-strip-pick edge-dashed" disabled={busy}>
          <Images size={28} weight="light" aria-hidden />
          <span>{busy ? t('finance.picture.working') : t('finance.picture.empty')}</span>
        </styled.button>
      )}
      {src && (
        <styled.label display="flex" flexDirection="column" gap="1" fontSize="13px" color="muted">
          {t('finance.picture.focus')}
          <input type="range" min={0} max={100} value={value.focus} onChange={(e) => onChange({ ...value, focus: Number(e.target.value) })} className="range" />
        </styled.label>
      )}
      {ready && (
        <Muted fontSize="12px">
          {t('finance.picture.credit')} <a href={`https://unsplash.com/photos/${ready.photo}`} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>@{ready.author}</a> · Unsplash
        </Muted>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <ButtonRow>
        <Button variant="outline" size="sm" icon={<UploadSimple size={18} weight="light" aria-hidden />} onClick={() => input.current?.click()} disabled={busy}>{src ? t('finance.picture.change') : t('finance.picture.add')}</Button>
        <Button variant="outline" size="sm" icon={<Images size={18} weight="light" aria-hidden />} onClick={() => setGallery((g) => !g)} aria-expanded={gallery}>{t('finance.picture.ready')}</Button>
        {src && <Button variant="outline" size="sm" icon={<Trash size={18} weight="light" aria-hidden />} onClick={() => onChange({ image: null, focus: 50, file: null, preview: null })}>{t('finance.picture.remove')}</Button>}
      </ButtonRow>
      {gallery && (
        <styled.div display="flex" flexDirection="column" gap="3">
          <div className="goal-themes" role="tablist" aria-label={t('finance.picture.ready')}>
            {GOAL_THEMES.map((th) => (
              <button key={th} type="button" role="tab" aria-selected={theme === th} className="goal-theme edge-chip" onClick={() => setTheme(th)}>{t(`finance.picture.themes.${th}`)}</button>
            ))}
          </div>
          <div className="goal-gallery" role="tabpanel" aria-label={t(`finance.picture.themes.${theme}`)}>
            {GOAL_PICTURES.filter((p) => p.theme === theme).map((p) => (
              <button key={p.key} type="button" className="goal-thumb" aria-pressed={value.image === p.key}
                aria-label={`${t(`finance.picture.themes.${p.theme}`)} ${p.key.split('-')[1]}`}
                onClick={() => onChange({ image: p.key, focus: 50, file: null, preview: null })}>
                <img src={`/goals/${p.key}.webp`} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
        </styled.div>
      )}
      {error && <Muted role="alert" color="negative" fontSize="13px">{error}</Muted>}
    </styled.div>
  )
}
