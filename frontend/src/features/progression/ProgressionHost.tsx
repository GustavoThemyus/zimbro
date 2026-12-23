import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { Gamification } from '../../lib/types'
import { Button } from '../../components/ui'
import { levelFeedback } from './feedback'
import { celebrationFor, type Celebration } from './levelUp'
import { RankBadge } from './RankBadge'
import { RankIcon } from './RankIcon'

/** Mounted once in the shell. Watches the level and shows the "Leveled up!" toast or the rank screen. */
export function ProgressionHost() {
  const qc = useQueryClient()
  const g = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [shown, setShown] = useState<Celebration>({ kind: 'none' })
  const handled = useRef(0)
  const level = g.data?.global.level
  const celebrated = g.data?.levelCelebrated

  useEffect(() => {
    if (level === undefined || celebrated === undefined || level <= handled.current) return
    const c = celebrationFor(level, celebrated)
    if (c.kind === 'none') return
    handled.current = level
    setShown(c)
    levelFeedback(c.kind)
    void api('/api/gamification/celebrated', { method: 'POST', json: { level } })
      .then(() => qc.invalidateQueries({ queryKey: ['gamification'] }))
      .catch(() => { handled.current = 0 })
  }, [level, celebrated, qc])

  useEffect(() => {
    if (shown.kind !== 'toast') return
    const id = window.setTimeout(() => setShown({ kind: 'none' }), 3200)
    return () => window.clearTimeout(id)
  }, [shown])

  if (shown.kind === 'toast') return <LevelToast level={shown.level} />
  if (shown.kind === 'rank') return <RankUp level={shown.level} rank={shown.rank} onClose={() => setShown({ kind: 'none' })} />
  return null
}

function LevelToast({ level }: { level: number }) {
  const { t } = useTranslation()
  return (
    <div className="lv-toast" role="status" aria-live="polite">
      <span className="lv-toast-bar" aria-hidden />
      <RankIcon level={level} size={30} className="lv-toast-icon" />
      <div>
        <p className="lv-toast-title">{t('progression.leveledUp')}</p>
        <p className="lv-toast-sub">{t('progression.levelN', { level })}</p>
      </div>
    </div>
  )
}

function RankUp({ level, rank, onClose }: { level: number; rank: number; onClose: () => void }) {
  const { t } = useTranslation()
  const [n, setN] = useState(Math.max(1, level - 9))
  useEffect(() => {
    const from = Math.max(1, level - 9)
    const steps = level - from
    if (steps <= 0) return
    let i = 0
    const id = window.setInterval(() => { i += 1; setN(from + i); if (i >= steps) window.clearInterval(id) }, 90)
    return () => window.clearInterval(id)
  }, [level])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="rank-overlay" role="dialog" aria-modal="true" aria-labelledby="rank-title">
      <RankIcon level={level} size={420} strokeWidth={0.6} className="rank-watermark" />
      <div className="rank-card">
        <div className="rank-badge"><RankBadge rank={rank} size={168} glow /></div>
        <p className="rank-eyebrow">{t('progression.rankUp')}</p>
        <h2 id="rank-title" className="rank-name">{t(`ranks.r${rank}`)}</h2>
        <p className="rank-level">{t('progression.levelN', { level: n })}</p>
        <p className="rank-line">{t(`progression.rankLine.${rank >= 14 ? 'olympus' : 'army'}`)}</p>
        <styled.div mt="6" w="full"><Button w="full" autoFocus onClick={onClose}>{t('progression.continue')}</Button></styled.div>
      </div>
    </div>
  )
}
