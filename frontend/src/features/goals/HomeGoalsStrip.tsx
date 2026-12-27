import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { NavHint } from '../../components/NavHint'
import { Badge, Card, Eyebrow } from '../../components/ui'
import { useGoals } from '../finance/common'
import { useGoalAct, useLifeGoals } from './common'
import { FinanceGoalCard, LifeGoalCard } from './GoalCard'
import { stripGoals } from './goalMath'
import { useRewardNote } from './useRewardNote'

const EVERY = 8000

/**
 * Home: one open goal at a time, as the full card from the Goals page (picture, progress, next step or number, pace, habits).
 * It moves on by itself every 8 s, pauses while pointed at, focused or the tab is hidden, and arrows, dots or a swipe move it by hand.
 */
export function HomeGoalsStrip() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const life = useLifeGoals()
  const fin = useGoals()
  const { note, show } = useRewardNote()
  const act = useGoalAct(show)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [tick, setTick] = useState(0) // restarts the 8 s after a manual move
  const touch = useRef<number | null>(null)

  const items = life.isPending || fin.isPending ? [] : stripGoals(life.data ?? [], fin.data ?? [])
  const n = items.length
  const at = n ? Math.min(index, n - 1) : 0

  useEffect(() => {
    if (n < 2 || paused) return
    const id = setInterval(() => { if (!document.hidden) setIndex((i) => (i + 1) % n) }, EVERY)
    return () => clearInterval(id)
  }, [n, paused, tick])

  if (life.isPending || fin.isPending) return null
  const go = (i: number) => { setIndex(((i % n) + n) % n); setTick((x) => x + 1) }

  const header = (
    <styled.div className="goal-shell-head" display="flex" alignItems="baseline" justifyContent="space-between" gap="3">
      <Eyebrow dash>{t('goals.strip')}</Eyebrow>
      <styled.div display="flex" alignItems="center" gap="3">
        <styled.span role="status" aria-live="polite" className="reward-note">{note && <Badge tone={note.taken ? undefined : 'positive'}>{note.text}</Badge>}</styled.span>
        {n > 0 && <NavHint to="/metas">{t('hints.goals')}</NavHint>}
      </styled.div>
    </styled.div>
  )

  if (n === 0) {
    return (
      <Card>
        <styled.div mb="3">{header}</styled.div>
        <Link to="/metas?meta=nova" className="goal-cover goal-cover-new edge-dashed">
          <Plus size={24} weight="light" aria-hidden />
          <span><strong>{t('goals.empty')}</strong><br /><span className="goal-cover-sub">{t('goals.emptyHelp')}</span></span>
        </Link>
      </Card>
    )
  }

  return (
    // one card holds it all (title, the goal, the dots), stretched to the water card's height beside it
    <Card className="goal-shell" p="0" aria-roledescription={t('goals.carousel')} aria-label={t('goals.strip')} role="region"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false) }}>
      {header}
      <div className="goal-carousel"
        onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          if (touch.current === null) return
          const dx = e.changedTouches[0].clientX - touch.current
          touch.current = null
          if (Math.abs(dx) > 48) go(at + (dx < 0 ? 1 : -1))
        }}>
        {/* every slide sits in the same grid cell, so the box keeps the tallest card's height and nothing below jumps */}
        <div className="goal-carousel-track">
          {items.map((x, i) => (
            <div key={`${x.kind}-${x.goal.id}`} className="goal-slide" data-pos={i === at ? 'now' : i < at ? 'before' : 'after'}
              aria-hidden={i !== at} inert={i !== at} role="group" aria-roledescription={t('goals.slide')} aria-label={t('goals.slideOf', { n: i + 1, total: n })}>
              {x.kind === 'life'
                ? <LifeGoalCard goal={x.goal} onOpen={() => navigate(`/metas?meta=${x.goal.id}`)} onCheck={(sid, done) => void act.check(x.goal, sid, done)} onNumber={(v) => void act.number(x.goal, v)} />
                : <FinanceGoalCard goal={x.goal} />}
            </div>
          ))}
        </div>
        {n > 1 && (
          <>
            <button type="button" className="goal-carousel-arrow" data-side="prev" aria-label={t('goals.prevOne')} onClick={() => go(at - 1)}><CaretLeft size={18} weight="bold" aria-hidden /></button>
            <button type="button" className="goal-carousel-arrow" data-side="next" aria-label={t('goals.nextOne')} onClick={() => go(at + 1)}><CaretRight size={18} weight="bold" aria-hidden /></button>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="goal-dots">
          {items.map((x, i) => (
            <button key={`${x.kind}-${x.goal.id}`} type="button" className="goal-dot" aria-current={i === at ? 'true' : undefined}
              aria-label={`${t('goals.slideOf', { n: i + 1, total: n })}: ${x.goal.name}`} onClick={() => go(i)} />
          ))}
        </div>
      )}
    </Card>
  )
}
