import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GoalChange } from '../../lib/types'

/** The short line under the header after a change: what it paid, what went back, or that the goal was reached. */
export function useRewardNote() {
  const { t } = useTranslation()
  const [note, setNote] = useState<{ text: string; taken: boolean } | null>(null)
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 4500); return () => clearTimeout(id) }, [note])
  const show = (c: GoalChange | null) => {
    if (!c) return
    const r = c.reward
    const paid = r.tokens > 0 || r.xp > 0 ? t('finance.rewardLine', { tokens: r.tokens, xp: r.xp }) : null
    if (c.reached) setNote({ text: [t('goals.reached'), paid].filter(Boolean).join(' · '), taken: false })
    else if (r.tokens < 0 || r.xp < 0) setNote({ text: [c.reopened ? t('goals.reopened') : null, t('routine.takenBack', { tokens: -r.tokens, xp: -r.xp })].filter(Boolean).join(' · '), taken: true })
    else if (paid) setNote({ text: paid, taken: false })
  }
  return { note, show }
}
