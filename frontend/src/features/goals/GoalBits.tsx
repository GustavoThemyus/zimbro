import { useTranslation } from 'react-i18next'
import { Fire, Sparkle } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { IconRing } from '../../components/ui'
import type { LinkedHabit } from '../../lib/types'
import { habitIcon } from '../routine/common'
import { formatDay, type Pace } from './goalMath'

const DOT: Record<Pace['status'], string> = { AHEAD: 'var(--positive)', ON_TRACK: 'currentColor', BEHIND: 'var(--warning, #d9a23a)' }

/**
 * One quiet line on where a goal stands against its deadline: "Atrasado · faltam 12 dias · R$ 27/dia".
 * amount formats what it takes per day or per week (money, a number with its unit, or steps).
 */
export function PaceLine({ pace, amount }: { pace: Pace | null; amount: (value: number, per: 'day' | 'week') => string }) {
  const { t } = useTranslation()
  if (!pace) return null
  // under one a day reads better per week (2 livros/semana, not 0,29 livro/dia)
  const per = pace.perDay >= 1 || pace.daysLeft <= 7 ? 'day' : 'week'
  const need = amount(per === 'day' ? pace.perDay : pace.perWeek, per)
  return (
    <styled.p display="flex" alignItems="center" gap="2" fontSize="12px" color="muted" className="goal-pace" data-status={pace.status}>
      <styled.span w="8px" h="8px" borderRadius="999px" flexShrink="0" style={{ background: DOT[pace.status] }} aria-hidden />
      <span>
        <styled.span color="gray.12" fontWeight="500">{t(`goals.pace.${pace.status}`)}</styled.span>
        {' · '}{t('goals.pace.daysLeft', { count: pace.daysLeft })}
        {' · '}{need}
      </span>
    </styled.p>
  )
}

/**
 * Going past the goal: how far past, what the bonus has paid so far, and whether it still adds up (until the deadline).
 * At the target with a deadline still ahead it invites to go further; without a deadline it says one is needed.
 */
export function OvershootLine({ current, target, deadline, tokens, xp, today }: {
  current: number; target: number | null; deadline: string | null; tokens: number; xp: number; today: string
}) {
  const { t, i18n } = useTranslation()
  if (!target || target <= 0 || current < target) return null
  const open = !!deadline && deadline >= today
  const pct = Math.round(Math.min(1, (current - target) / target) * 100)
  const maxed = pct >= 100
  const until = deadline ? formatDay(deadline, i18n.language) : ''
  if (pct === 0) {
    if (!open) return deadline ? null : <styled.p fontSize="12px" color="muted" className="goal-over">{t('goals.over.needDeadline')}</styled.p>
    return (
      <styled.p display="flex" alignItems="center" gap="2" fontSize="12px" color="muted" className="goal-over">
        <Sparkle size={14} weight="light" aria-hidden />{t('goals.over.invite', { date: until })}
      </styled.p>
    )
  }
  return (
    <styled.div display="flex" alignItems="flex-start" gap="2" fontSize="12px" className="goal-over" data-on={open && !maxed ? 'true' : undefined}>
      <Sparkle size={16} weight="fill" aria-hidden />
      <styled.span display="flex" flexDirection="column" gap="0.5">
        <styled.span color="gray.12" fontWeight="500">{t('goals.over.past', { pct })} · {t('goals.over.paid', { tokens, xp })}</styled.span>
        <styled.span color="muted">{maxed ? t('goals.over.maxed') : open ? t('goals.over.until', { date: until }) : t('goals.over.closed')}</styled.span>
      </styled.span>
    </styled.div>
  )
}

/** The habits a goal leans on, with their streak. */
export function HabitChips({ habits }: { habits: LinkedHabit[] }) {
  const { t } = useTranslation()
  if (!habits.length) return null
  return (
    <styled.ul display="flex" flexWrap="wrap" gap="2" listStyle="none" p="0" m="0" aria-label={t('goals.habits')}>
      {habits.map((h) => (
        <styled.li key={h.id} display="inline-flex" alignItems="center" gap="1.5" fontSize="12px" color="muted" pr="2" borderRadius="999px" className="goal-habit"
          title={h.monthPct != null ? t('goals.monthPct', { pct: h.monthPct }) : undefined}>
          <IconRing icon={habitIcon(h.icon)} size={24} color={h.color} />
          <styled.span color="gray.12" maxW="120px" truncate>{h.name}</styled.span>
          <Fire size={14} weight={h.streak > 0 ? 'fill' : 'light'} aria-hidden style={{ color: h.streak > 0 ? 'var(--accent)' : undefined }} />
          <span>{t('goals.streak', { count: h.streak })}</span>
        </styled.li>
      ))}
    </styled.ul>
  )
}

