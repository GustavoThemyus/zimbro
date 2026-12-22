import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Wallet } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { FinReward, Gamification } from '../../lib/types'
import { Badge, Card, Display, Eyebrow, IconRing, Muted, ProgressBar, Segmented, Stat } from '../../components/ui'
import { AccountsTab } from './AccountsTab'
import { EntriesTab } from './EntriesTab'
import { GoalsTab } from './GoalsTab'
import { SummaryTab } from './SummaryTab'
import { useSummary } from './common'

type Tab = 'summary' | 'entries' | 'accounts' | 'goals'

export function FinancePage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const summary = useSummary()
  const [tab, setTab] = useState<Tab>('summary')
  const [note, setNote] = useState<string | null>(null)
  const level = data?.finance

  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 4500); return () => clearTimeout(id) }, [note])
  const onReward = (r: FinReward, extra?: string) => {
    const line = r.tokens > 0 || r.xp > 0 ? t('finance.rewardLine', { tokens: r.tokens, xp: r.xp }) : ''
    const text = [extra, line].filter(Boolean).join(' · ')
    if (text) setNote(text)
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="4" maxW="720px">
      <styled.div display="flex" alignItems="center" gap="4">
        <IconRing icon={Wallet} size={48} />
        <div>
          <Display>{t('modules.finance.name')}</Display>
          <Muted>{t('modules.finance.tagline')}</Muted>
        </div>
      </styled.div>
      <Card tone="light">
        <Eyebrow mb="4" color="fg.highlightMuted">{t('home.level')}</Eyebrow>
        <Stat tone="light" value={level?.level ?? 1} label={t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })} />
        <styled.div mt="4"><ProgressBar onLight label={t('home.level')} value={level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0} /></styled.div>
      </Card>
      <Segmented<Tab> label={t('modules.finance.name')} value={tab} onChange={setTab}
        options={[
          { value: 'summary', label: t('finance.tabs.summary') }, { value: 'entries', label: t('finance.tabs.entries') },
          { value: 'accounts', label: t('finance.tabs.accounts') }, { value: 'goals', label: t('finance.tabs.goals') },
        ]} />
      {note && <styled.div role="status" display="flex" justifyContent="center"><Badge tone="positive" pulse>{note}</Badge></styled.div>}
      {tab === 'summary' && <SummaryTab />}
      {tab === 'entries' && <EntriesTab onReward={(r) => onReward(r)} />}
      {tab === 'accounts' && <AccountsTab />}
      {tab === 'goals' && <GoalsTab primary={summary.data?.primaryCurrency ?? 'BRL'} onReward={onReward} />}
    </styled.div>
  )
}
