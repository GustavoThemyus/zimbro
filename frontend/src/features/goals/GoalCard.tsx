import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Flag, Minus, PiggyBank, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Badge, Button, Card, CheckBall, IconRing, Muted, ProgressBar } from '../../components/ui'
import { GoalStrip, useGoalPictureUrl } from '../../components/goal-picture'
import { NavHint } from '../../components/NavHint'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { FinGoal, LifeGoal } from '../../lib/types'
import { financePicture } from '../finance/goalPicture'
import { lifePicture } from './common'
import { financePace, financeProgress, formatDay, formatNumber, lifePace, lifeProgress, localToday, nextStep, stepsDone } from './goalMath'
import { HabitChips, OvershootLine, PaceLine } from './GoalBits'

/** The frame both kinds of goal share: the cover with the title over it, or a quiet icon row when there is no picture. */
function Frame({ src, focus, title, meta, badge, onOpen, openLabel, icon, children }: {
  src: string | null; focus: number; title: string; meta?: string; badge?: ReactNode; onOpen: () => void; openLabel: string; icon: React.ElementType; children: ReactNode
}) {
  const head = (
    <styled.button type="button" onClick={onOpen} aria-label={openLabel} className="edge-opener" bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" p="0" minW="0"
      _focusVisible={{ outline: '1px solid var(--focus)' }}>
      <styled.p fontSize="15px" fontWeight="600" lineClamp="2">{title}</styled.p>
      {meta && <Muted fontSize="12px">{meta}</Muted>}
    </styled.button>
  )
  // the whole card opens the goal (its buttons and links keep their own job), so the whole card lights up on hover
  const openFromCard = (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest('button, a, input, select, textarea, label')) onOpen() }
  if (src) {
    return (
      <Card className="goal-card goal-card-pic edge-host edge-whole" onClick={openFromCard}>
        <GoalStrip src={src} focus={focus} top={badge}>{head}</GoalStrip>
        <div className="goal-body">{children}</div>
      </Card>
    )
  }
  return (
    <Card className="goal-card edge-host edge-whole" onClick={openFromCard}>
      <styled.div display="flex" alignItems="center" gap="3"><IconRing icon={icon} size={40} />{head}{badge}</styled.div>
      <div className="goal-body">{children}</div>
    </Card>
  )
}

/** A personal or professional goal: next step to tick (or the number with −/+), and the habits it leans on. */
export function LifeGoalCard({ goal: g, onOpen, onCheck, onNumber, busy }: {
  goal: LifeGoal; onOpen: () => void; onCheck: (stepId: string, done: boolean) => void; onNumber: (value: number) => void; busy?: boolean
}) {
  const { t, i18n } = useTranslation()
  const src = useGoalPictureUrl(g.image ? lifePicture(g) : null)
  const lng = i18n.language
  const next = nextStep(g)
  const meta = [t(`goals.area.${g.area}`), g.deadline && t('goals.until', { date: formatDay(g.deadline, lng) })].filter(Boolean).join(' · ')
  return (
    <Frame src={src} focus={g.imageFocus} title={g.name} meta={meta} onOpen={onOpen} openLabel={t('goals.open', { name: g.name })} icon={Flag}
      badge={g.completedOn && <Badge tone="positive" pill>{t('goals.done')}</Badge>}>
      <ProgressBar label={g.name} value={lifeProgress(g) * 100} over={g.mode === 'NUMBER' && g.target ? g.current / g.target : undefined} />
      {g.mode === 'STEPS' ? (
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
          {next ? (
            <styled.button type="button" disabled={busy} onClick={() => onCheck(next.id, true)} aria-label={t('goals.doneStep', { title: next.title })}
              display="flex" alignItems="center" gap="3" minW="0" minH="44px" bg="transparent" borderWidth="0" p="0" cursor="pointer" color="gray.12" textAlign="left"
              _focusVisible={{ outline: '1px solid var(--focus)' }}>
              <CheckBall checked={false} size={24} />
              <styled.span fontSize="14px" lineClamp="2">{next.title}</styled.span>
            </styled.button>
          ) : <Muted fontSize="13px">{g.steps.length ? t('goals.reached') : t('goals.noSteps')}</Muted>}
          {g.steps.length > 0 && <Muted fontSize="12px" flexShrink="0" fontVariantNumeric="tabular-nums">{t('goals.ofSteps', { done: stepsDone(g), total: g.steps.length })}</Muted>}
        </styled.div>
      ) : (
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
          <styled.p fontSize="14px" fontVariantNumeric="tabular-nums">
            {t('goals.ofNumber', { current: formatNumber(g.current, lng), target: formatNumber(g.target ?? 0, lng) })}{g.unit ? ` ${g.unit}` : ''}
          </styled.p>
          <styled.div display="flex" gap="2">
            <Button size="sm" variant="outline" aria-label={t('goals.minus')} disabled={busy || g.current <= 0} onClick={() => onNumber(Math.max(0, g.current - 1))} icon={<Minus size={18} weight="bold" aria-hidden />} />
            <Button size="sm" variant="outline" aria-label={t('goals.plus')} disabled={busy} onClick={() => onNumber(g.current + 1)} icon={<Plus size={18} weight="bold" aria-hidden />} />
          </styled.div>
        </styled.div>
      )}
      <PaceLine pace={lifePace(g, localToday())} amount={(v, per) => g.mode === 'NUMBER'
        ? t(`goals.pace.${per}`, { value: `${formatNumber(Math.round(v * 10) / 10, lng)}${g.unit ? ` ${g.unit}` : ''}` })
        : t(`goals.pace.${per}`, { value: t('goals.pace.steps', { count: Math.ceil(v) }) })} />
      {g.mode === 'NUMBER' && <OvershootLine current={g.current} target={g.target} deadline={g.deadline} tokens={g.bonusTokens} xp={g.bonusXp} today={localToday()} />}
      <HabitChips habits={g.habits} />
    </Frame>
  )
}

/** A financial goal shown among the others: its money and a way into Finance, where it is edited. */
export function FinanceGoalCard({ goal: g }: { goal: FinGoal }) {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const navigate = useNavigate()
  const src = useGoalPictureUrl(g.image ? financePicture(g) : null)
  const lng = i18n.language
  const meta = [t('goals.area.FINANCE'), g.deadline && t('goals.until', { date: formatDay(g.deadline, lng) })].filter(Boolean).join(' · ')
  return (
    <Frame src={src} focus={g.imageFocus} title={g.name} meta={meta} icon={PiggyBank} openLabel={t('goals.openFinance')}
      onOpen={() => navigate('/financeiro?aba=metas')} badge={g.completedOn && <Badge tone="positive" pill>{t('goals.done')}</Badge>}>
      <div className="goal-progress">
        <ProgressBar label={g.name} value={financeProgress(g) * 100} over={g.target > 0 ? g.saved / g.target : undefined} />
        <Muted fontSize="13px">{mask(hidden, `${formatMoney(g.saved, g.currency, lng)} ${t('finance.of')} ${formatMoney(g.target, g.currency, lng)}`)}</Muted>
      </div>
      {!hidden && <PaceLine pace={financePace(g, localToday())} amount={(v, per) => t(`goals.pace.${per}`, { value: formatMoney(v, g.currency, lng) })} />}
      <OvershootLine current={g.saved} target={g.target} deadline={g.deadline} tokens={g.bonusTokens} xp={g.bonusXp} today={localToday()} />
      <HabitChips habits={g.habits} />
      <NavHint to="/financeiro?aba=metas">{t('goals.openFinance')}</NavHint>
    </Frame>
  )
}
