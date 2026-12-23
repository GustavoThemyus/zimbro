import { useTranslation } from 'react-i18next'
import { Fire } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { IconRing } from '../../components/ui'
import type { LinkedHabit } from '../../lib/types'
import { habitIcon } from '../routine/common'
import type { Pace } from './goalMath'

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

