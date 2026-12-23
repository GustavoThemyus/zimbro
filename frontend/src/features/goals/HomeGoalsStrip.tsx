import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CaretRight, Flag, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Card, Eyebrow } from '../../components/ui'
import { GoalStrip, useGoalPictureUrl } from '../../components/goal-picture'
import { ScrollRow } from '../../components/layout/ScrollRow'
import { useGoals } from '../finance/common'
import { financePicture } from '../finance/goalPicture'
import { lifePicture, useLifeGoals } from './common'
import { financeProgress, lifeProgress, stepsDone, stripGoals, type AnyGoal } from './goalMath'

/** One cover: the goal's photo, its name over the vignette and a thin line of how far it is. */
function Cover({ x }: { x: AnyGoal }) {
  const { t } = useTranslation()
  const g = x.goal
  const src = useGoalPictureUrl(!g.image ? null : x.kind === 'life' ? lifePicture(x.goal) : financePicture(x.goal))
  const p = x.kind === 'life' ? lifeProgress(x.goal) : financeProgress(x.goal)
  const sub = x.kind === 'life' && x.goal.mode === 'STEPS' && x.goal.steps.length
    ? t('goals.ofSteps', { done: stepsDone(x.goal), total: x.goal.steps.length })
    : `${Math.round(p * 100)}%`
  return (
    <Link to={x.kind === 'life' ? `/metas?meta=${g.id}` : '/financeiro?aba=metas'} className="goal-cover" aria-label={`${g.name}, ${sub}`}>
      <GoalStrip src={src} focus={g.imageFocus} progress={p}>
        <span className="goal-cover-text">
          <span className="goal-cover-name">{g.name}</span>
          <span className="goal-cover-sub">{sub}</span>
        </span>
      </GoalStrip>
    </Link>
  )
}

/** Home: the open goals as a row of covers (photos first), ending in "see all"; an invitation when there are none. */
export function HomeGoalsStrip() {
  const { t } = useTranslation()
  const life = useLifeGoals()
  const fin = useGoals()
  if (life.isPending || fin.isPending) return null
  const items = stripGoals(life.data ?? [], fin.data ?? [])
  return (
    <Card>
      <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3" mb="4">
        <Eyebrow dash>{t('goals.strip')}</Eyebrow>
        {items.length > 0 && <Link to="/metas" style={{ fontSize: 13, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>{t('goals.seeAll')}<CaretRight size={12} weight="bold" aria-hidden /></Link>}
      </styled.div>
      {items.length === 0 ? (
        <Link to="/metas?meta=nova" className="goal-cover goal-cover-new edge-dashed">
          <Plus size={24} weight="light" aria-hidden />
          <span><strong>{t('goals.empty')}</strong><br /><span className="goal-cover-sub">{t('goals.emptyHelp')}</span></span>
        </Link>
      ) : (
        <ScrollRow gap={12} prevLabel={t('goals.prev')} nextLabel={t('goals.next')} aria-label={t('goals.strip')}>
          {items.map((x) => <Cover key={`${x.kind}-${x.goal.id}`} x={x} />)}
          <Link to="/metas" className="goal-cover goal-cover-all edge-dashed"><Flag size={24} weight="light" aria-hidden />{t('goals.seeAll')}</Link>
        </ScrollRow>
      )}
    </Card>
  )
}
