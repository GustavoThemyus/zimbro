import { useState } from 'react'
import { Medal } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { GridSkeleton } from '../../components/skeletons'
import { Card, ChoiceGroup, EmptyState, Eyebrow, IconRing, Muted, ProgressBar } from '../../components/ui'
import { useAchievements } from '../../lib/progress'
import type { AchModule, AchievementItem } from '../../lib/types'
import { RankIcon } from '../progression/RankIcon'
import { MODULE_COLOR, MODULE_ICON, NAMED, TIER_COLOR, medalOf } from './common'

type Filter = 'ALL' | AchModule

export function AchievementsTab() {
  const { t, i18n } = useTranslation()
  const { data } = useAchievements()
  const [filter, setFilter] = useState<Filter>('ALL')
  if (!data) return <GridSkeleton cards={6} h="110px" />
  const done = data.reduce((n, a) => n + a.tier, 0)
  const total = data.reduce((n, a) => n + a.thresholds.length, 0)
  const allGold = data.every((a) => a.tier === a.thresholds.length)
  // earned ones on top (most valuable medal first); below the line, what still has a tier to reach
  const earned = data.filter((a) => a.tier > 0).sort((x, y) => medalOf(y.tier, y.thresholds.length) - medalOf(x.tier, x.thresholds.length))
  const open = data.filter((a) => a.tier < a.thresholds.length)
  const list = filter === 'ALL' ? open : open.filter((a) => a.module === filter)
  const fmt = (n: number) => new Intl.NumberFormat(i18n.language).format(n)
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Card>
        <styled.div display="flex" alignItems="center" gap="4">
          <RankIcon level={allGold ? 200 : 150} size={56} />
          <styled.div flex="1" minW="0">
            <styled.p fontSize="15px" fontWeight="600">{t('progress.summary', { done, total })}</styled.p>
            <styled.div mt="3"><ProgressBar label={t('progress.summary', { done, total })} value={(done / total) * 100} color="var(--accent)" /></styled.div>
            {allGold && <Muted fontSize="13px" mt="2">{t('progress.allGold')}</Muted>}
          </styled.div>
        </styled.div>
      </Card>
      <section aria-labelledby="ach-earned">
        <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3" mb="3">
          <Eyebrow id="ach-earned" dash>{t('progress.earned')}</Eyebrow>
          {earned.length > 0 && <Muted fontSize="13px" fontVariantNumeric="tabular-nums">{earned.length}</Muted>}
        </styled.div>
        {earned.length === 0
          ? <EmptyState icon={Medal}>{t('progress.earnedEmpty')}</EmptyState>
          : (
            <styled.ul display="grid" gridTemplateColumns="repeat(auto-fill, minmax(150px, 1fr))" gap="3" listStyle="none" p="0" m="0">
              {earned.map((a) => <EarnedTile key={a.code} a={a} />)}
            </styled.ul>
          )}
      </section>
      <styled.hr border="0" borderTop="1px solid var(--colors-hairline)" my="1" />
      <ChoiceGroup<Filter> label={t('progress.tabs.achievements')} value={filter} onChange={setFilter} mark={false}
        options={(['ALL', 'ROUTINE', 'FINANCE', 'TRAINING', 'BJJ', 'SYSTEM'] as Filter[]).map((f) => ({ value: f, label: t(`progress.filter.${f}`) }))} />
      <CardGrid>
        {list.map((a) => <AchievementCard key={a.code} a={a} fmt={fmt} />)}
      </CardGrid>
    </styled.div>
  )
}

/** Tier pips: one per tier the achievement has, lit in its medal color up to the tier reached. */
function Pips({ a }: { a: AchievementItem }) {
  const { t } = useTranslation()
  const n = a.thresholds.length
  const medal = medalOf(a.tier, n)
  return (
    <styled.div display="flex" gap="1" role="img" aria-label={a.tier ? `${t(`progress.tiers.${medal}`)} · ${a.tier}/${n}` : `0/${n}`}>
      {a.thresholds.map((_, i) => (
        <span key={i} className="tier-pip" data-on={a.tier > i ? 'true' : 'false'} style={{ '--pip': TIER_COLOR[medalOf(i + 1, n)] } as React.CSSProperties} />
      ))}
    </styled.div>
  )
}

/** An earned achievement: its icon in the module color with a soft glow, the name and its pips. */
function EarnedTile({ a }: { a: AchievementItem }) {
  const { t } = useTranslation()
  const [name] = t(`progress.ach.${a.code}`, { returnObjects: true }) as unknown as [string]
  const color = MODULE_COLOR[a.module]
  return (
    <styled.li className="edge card-glass" bg="surface.card" borderRadius="card" p="3" display="flex" flexDirection="column" alignItems="center" gap="2" textAlign="center">
      <span className="icon-glow icon-glow-strong" style={{ '--glow': color } as React.CSSProperties}>
        <IconRing icon={MODULE_ICON[a.module]} size={44} color={color} />
      </span>
      <styled.span fontSize="13px" fontWeight="600" lineHeight="1.3" lineClamp={2}>{name}</styled.span>
      <Pips a={a} />
    </styled.li>
  )
}

function AchievementCard({ a, fmt }: { a: AchievementItem; fmt: (n: number) => string }) {
  const { t } = useTranslation()
  const [name, desc] = t(`progress.ach.${a.code}`, { returnObjects: true }) as unknown as [string, string]
  const named = NAMED[a.code]
  const n = a.thresholds.length
  const nextTier = Math.min(n, a.tier + 1)
  const nextMedal = medalOf(nextTier, n)
  const target = a.thresholds[nextTier - 1]
  const complete = a.tier === n
  // the bar matches the line under it: value out of the next threshold
  const pct = complete ? 100 : Math.max(0, Math.min(100, (a.value / target) * 100))
  const label = (n: number) => (named ? named(n, t) : fmt(n))
  const locked = a.tier === 0
  return (
    <Card style={locked ? { opacity: 0.78 } : undefined}>
      <styled.div display="flex" alignItems="flex-start" gap="3">
        <IconRing icon={MODULE_ICON[a.module]} size={36} color={locked ? undefined : MODULE_COLOR[a.module]} />
        <styled.div flex="1" minW="0">
          <styled.p fontSize="15px" fontWeight="600">{name}</styled.p>
          <Muted fontSize="13px" mt="0.5">{desc.replace('{{n}}', label(target))}</Muted>
        </styled.div>
        <styled.div pt="1"><Pips a={a} /></styled.div>
      </styled.div>
      <styled.div mt="4">
        <ProgressBar label={name} value={pct} color={TIER_COLOR[complete ? 3 : nextMedal]} />
        <Muted fontSize="12px" mt="2">
          {complete ? t('progress.complete') : named ? `${t(`progress.tiers.${nextMedal}`)} · ${label(target)}` : t('progress.next', { value: fmt(Math.min(a.value, target)), target: fmt(target) })}
        </Muted>
      </styled.div>
    </Card>
  )
}
