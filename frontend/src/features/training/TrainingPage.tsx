import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Barbell } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { Gamification, TrResult } from '../../lib/types'
import { Badge, Card, Display, Eyebrow, IconRing, Muted, ProgressBar, Segmented, Stat } from '../../components/ui'
import { LogTab } from './LogTab'
import { ProgressTab } from './ProgressTab'
import { RoutinesTab } from './RoutinesTab'

type Tab = 'log' | 'progress' | 'routines'

export function TrainingPage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [tab, setTab] = useState<Tab>('log')
  const [note, setNote] = useState<string | null>(null)
  const level = data?.training
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 5000); return () => clearTimeout(id) }, [note])
  const onResult = (r: TrResult) => {
    const parts = [r.records.length ? t('training.record', { names: r.records.join(', ') }) : '', r.reward.tokens > 0 || r.reward.xp > 0 ? t('finance.rewardLine', { tokens: r.reward.tokens, xp: r.reward.xp }) : ''].filter(Boolean)
    setNote(parts.length ? parts.join(' · ') : t('training.saved'))
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4" maxW="720px">
      <styled.div display="flex" alignItems="center" gap="4">
        <IconRing icon={Barbell} size={48} />
        <div><Display>{t('modules.training.name')}</Display><Muted>{t('modules.training.tagline')}</Muted></div>
      </styled.div>
      <Card tone="light">
        <Eyebrow mb="4" color="fg.highlightMuted">{t('home.level')}</Eyebrow>
        <Stat tone="light" value={level?.level ?? 1} label={t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })} />
        <styled.div mt="4"><ProgressBar onLight label={t('home.level')} value={level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0} /></styled.div>
      </Card>
      <Segmented<Tab> label={t('modules.training.name')} value={tab} onChange={setTab}
        options={[{ value: 'log', label: t('training.tabs.log') }, { value: 'progress', label: t('training.tabs.progress') }, { value: 'routines', label: t('training.tabs.routines') }]} />
      {note && <styled.div role="status" display="flex" justifyContent="center"><Badge tone="positive" pulse>{note}</Badge></styled.div>}
      {tab === 'log' && <LogTab onResult={onResult} />}
      {tab === 'progress' && <ProgressTab />}
      {tab === 'routines' && <RoutinesTab />}
    </styled.div>
  )
}
