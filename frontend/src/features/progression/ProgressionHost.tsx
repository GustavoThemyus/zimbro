import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { Gamification, Unlocked } from '../../lib/types'
import { useAchievements, useShop } from '../../lib/progress'
import { NAMED, TIER_COLOR } from '../achievements/common'
import { burst } from './effects'
import { Medal } from '@phosphor-icons/react'
import { Button } from '../../components/ui'
import { feedback } from './feedback'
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
  const shop = useShop()
  const owns = (code: string) => !!shop.data?.effects && !!shop.data.items.find((i) => i.code === code && i.owned)
  const [queue, setQueue] = useState<Unlocked[]>([])
  const seenSent = useRef('')
  const fresh = g.data?.newAchievements

  // new achievement tiers: queue them for the toast and mark them seen once, so they are celebrated once
  useEffect(() => {
    if (!fresh?.length) return
    const key = fresh.map((a) => `${a.code}:${a.tier}`).join(',')
    if (seenSent.current === key) return
    seenSent.current = key
    setQueue((q) => [...q, ...fresh])
    void api('/api/achievements/seen', { method: 'POST' }).then(() => {
      void qc.invalidateQueries({ queryKey: ['gamification'] })
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['shop'] })
    }).catch(() => { seenSent.current = '' })
  }, [fresh, qc])

  useEffect(() => {
    if (level === undefined || celebrated === undefined || level <= handled.current) return
    const c = celebrationFor(level, celebrated)
    if (c.kind === 'none') return
    handled.current = level
    setShown(c)
    feedback(c.kind === 'rank' ? 'rank' : 'level')
    if (c.kind === 'rank' && owns('EFFECT_LAURELS')) burst('laurels')
    else if (owns('EFFECT_CONFETTI')) burst('confetti')
    void api('/api/gamification/celebrated', { method: 'POST', json: { level } })
      .then(() => qc.invalidateQueries({ queryKey: ['gamification'] }))
      .catch(() => { handled.current = 0 })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- owns() reads the latest shop state; re-running on it would re-celebrate
  }, [level, celebrated, qc])

  useEffect(() => {
    if (shown.kind !== 'toast') return
    const id = window.setTimeout(() => setShown({ kind: 'none' }), 3200)
    return () => window.clearTimeout(id)
  }, [shown])

  if (shown.kind === 'toast') return <LevelToast level={shown.level} />
  if (shown.kind === 'rank') return <RankUp level={shown.level} rank={shown.rank} onClose={() => setShown({ kind: 'none' })} />
  if (queue.length) return <AchievementSpotlight key={`${queue[0].code}:${queue[0].tier}:${queue.length}`} a={queue[0]} left={queue.length - 1} onClose={() => setQueue((q) => q.slice(1))} />
  return null
}

/** A new achievement tier, centred: the medal, its name, what it took and when. Several wait in line, one at a time. */
function AchievementSpotlight({ a, left, onClose }: { a: Unlocked; left: number; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const item = useAchievements().data?.find((x) => x.code === a.code)
  const [name, desc] = t(`progress.ach.${a.code}`, { returnObjects: true }) as unknown as [string, string]
  const medal = a.medal ?? a.tier
  const metal = TIER_COLOR[medal]
  const target = item?.thresholds[a.tier - 1]
  const named = NAMED[a.code]
  const what = target === undefined ? null : desc.replace('{{n}}', named ? named(target, t) : new Intl.NumberFormat(i18n.language).format(target))
  const at = item?.unlockedAt[a.tier - 1]
  const [opened] = useState(() => new Date())
  const when = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }).format(at ? new Date(at) : opened)
  // each new tier gets its own sound and pulse (the key remounts this per tier)
  useEffect(() => { feedback('achievement') }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="rank-overlay" role="dialog" aria-modal="true" aria-labelledby="ach-title" aria-describedby="ach-what" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ach-spot" style={{ '--metal': metal } as React.CSSProperties}>
        <span className="ach-spot-medal" aria-hidden><Medal size={64} weight="light" /></span>
        <p className="ach-spot-eyebrow">{t('progress.spotlight.title')} · {t(`progress.tiers.${medal}`)}</p>
        <h2 id="ach-title" className="ach-spot-name">{name}</h2>
        {what && <p id="ach-what" className="ach-spot-what">{what}</p>}
        <p className="ach-spot-when">{when}</p>
        <styled.div mt="6" w="full"><Button w="full" variant="solid" autoFocus onClick={onClose}>{left ? t('progress.spotlight.next', { count: left }) : t('progress.spotlight.ok')}</Button></styled.div>
      </div>
    </div>
  )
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
