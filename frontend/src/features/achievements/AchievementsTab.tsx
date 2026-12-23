import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { ListSkeleton } from '../../components/skeletons'
import { Card, ChoiceGroup, IconRing, Muted, ProgressBar } from '../../components/ui'
import { useAchievements } from '../../lib/progress'
import type { AchModule, AchievementItem } from '../../lib/types'
import { RankIcon } from '../progression/RankIcon'
import { MODULE_COLOR, MODULE_ICON, NAMED, TIER_COLOR } from './common'

type Filter = 'ALL' | AchModule

export function AchievementsTab() {
  const { t, i18n } = useTranslation()
  const { data } = useAchievements()
  const [filter, setFilter] = useState<Filter>('ALL')
  if (!data) return <ListSkeleton rows={5} end="value" />
  const done = data.reduce((n, a) => n + a.tier, 0)
  const total = data.length * 3
  const allGold = data.every((a) => a.tier === 3)
  const list = filter === 'ALL' ? data : data.filter((a) => a.module === filter)
  const fmt = (n: number) => new Intl.NumberFormat(i18n.language).format(n)
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Card hero>
        <styled.div display="flex" alignItems="center" gap="4">
          <RankIcon level={allGold ? 200 : 150} size={56} />
          <styled.div flex="1" minW="0">
            <styled.p fontSize="15px" fontWeight="600">{t('progress.summary', { done, total })}</styled.p>
            <styled.div mt="3"><ProgressBar label={t('progress.summary', { done, total })} value={(done / total) * 100} color="var(--accent)" /></styled.div>
            {allGold && <Muted fontSize="13px" mt="2">{t('progress.allGold')}</Muted>}
          </styled.div>
        </styled.div>
      </Card>
      <ChoiceGroup<Filter> label={t('progress.tabs.achievements')} value={filter} onChange={setFilter} mark={false}
        options={(['ALL', 'ROUTINE', 'FINANCE', 'TRAINING', 'SYSTEM'] as Filter[]).map((f) => ({ value: f, label: t(`progress.filter.${f}`) }))} />
      <CardGrid>
        {list.map((a) => <AchievementCard key={a.code} a={a} fmt={fmt} />)}
      </CardGrid>
    </styled.div>
  )
}

function AchievementCard({ a, fmt }: { a: AchievementItem; fmt: (n: number) => string }) {
  const { t } = useTranslation()
  const [name, desc] = t(`progress.ach.${a.code}`, { returnObjects: true }) as unknown as [string, string]
  const named = NAMED[a.code]
  const nextTier = Math.min(3, a.tier + 1) as 1 | 2 | 3
  const target = a.thresholds[nextTier - 1]
  // the bar matches the line under it: value out of the next threshold
  const pct = a.tier === 3 ? 100 : Math.max(0, Math.min(100, (a.value / target) * 100))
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
        <styled.div display="flex" gap="1" aria-label={a.tier ? t(`progress.tiers.${a.tier}`) : undefined} role="img" pt="1">
          {[1, 2, 3].map((tier) => (
            <span key={tier} className="tier-pip" data-on={a.tier >= tier ? 'true' : 'false'} style={{ '--pip': TIER_COLOR[tier] } as React.CSSProperties} />
          ))}
        </styled.div>
      </styled.div>
      <styled.div mt="4">
        <ProgressBar label={name} value={pct} color={a.tier === 3 ? TIER_COLOR[3] : TIER_COLOR[nextTier]} />
        <Muted fontSize="12px" mt="2">
          {a.tier === 3 ? t('progress.complete') : named ? `${t(`progress.tiers.${nextTier}`)} · ${label(target)}` : t('progress.next', { value: fmt(Math.min(a.value, target)), target: fmt(target) })}
        </Muted>
      </styled.div>
    </Card>
  )
}
