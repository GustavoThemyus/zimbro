import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { SealCheck } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button } from '../../components/ui'
import { useShop } from '../../lib/progress'
import type { RoutineOverview } from '../../lib/types'
import { effectOn } from '../achievements/shopShared'
import { burst } from '../progression/effects'
import { feedback } from '../progression/feedback'

const KEY = 'zimbro.dayComplete'

/** Every habit due today is done (or covered by a wildcard). Habits "N times a week" that don't fall on today are left out. */
export function dayCounts(o: RoutineOverview): { done: number; skipped: number; total: number; complete: boolean } {
  const due = o.habits.filter((h) => h.scheduledToday)
  const done = due.filter((h) => h.status === 'DONE').length
  const skipped = due.filter((h) => h.status === 'SKIP').length
  return { done, skipped, total: due.length, complete: !o.excusedToday && due.length > 0 && done > 0 && done + skipped === due.length }
}

/** True once per day: the first time the day becomes complete. Undoing and redoing a habit doesn't celebrate again. */
export function claimDayComplete(day: string): boolean {
  if (localStorage.getItem(KEY) === day) return false
  localStorage.setItem(KEY, day)
  return true
}

/** The day is complete: a centred card with the count, a way to close the day, and the usual sound, pulse and confetti. */
export function DayComplete({ done, skipped, onClose }: { done: number; skipped: number; onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const shop = useShop()
  const [fired] = useState(() => ({ v: false }))
  useEffect(() => {
    if (fired.v) return
    fired.v = true
    feedback('day')
    if (effectOn(shop.data, 'EFFECT_CONFETTI')) burst('confetti')
  }, [fired, shop.data])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="rank-overlay" role="dialog" aria-modal="true" aria-labelledby="day-title" aria-describedby="day-what" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="ach-spot day-spot">
        <span className="ach-spot-medal" aria-hidden><SealCheck size={64} weight="light" /></span>
        <p className="ach-spot-eyebrow">{t('routine.dayComplete.eyebrow')}</p>
        <h2 id="day-title" className="ach-spot-name">{t('routine.dayComplete.title')}</h2>
        <p id="day-what" className="ach-spot-what">
          {t('routine.dayComplete.body', { count: done })}
          {skipped > 0 && <> {t('routine.dayComplete.skipped', { count: skipped })}</>}
        </p>
        <styled.div mt="6" w="full" display="grid" gap="2">
          <Button w="full" variant="solid" autoFocus onClick={() => { onClose(); navigate('/fechamento') }}>{t('routine.dayComplete.closeDay')}</Button>
          <Button w="full" variant="ghost" onClick={onClose}>{t('routine.dayComplete.keep')}</Button>
        </styled.div>
      </div>
    </div>
  )
}
