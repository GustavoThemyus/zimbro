import { useEffect, useState } from 'react'
import { feedback } from '../progression/feedback'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Wallet } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { api } from '../../lib/api'
import type { FinReward, Gamification } from '../../lib/types'
import { Badge, Card, Eyebrow, Muted, Segmented } from '../../components/ui'
import { MonthRuleSection } from './MonthRule'
import { AccountsTab } from './AccountsTab'
import { SubscriptionsTab } from './SubscriptionsTab'
import { PaySection } from './PaySection'
import { EntriesTab } from './EntriesTab'
import { GoalsTab } from './GoalsTab'
import { SummaryTab } from './SummaryTab'
import { useSummary } from './common'
import { useSearchParams } from 'react-router-dom'

type Tab = 'summary' | 'entries' | 'subscriptions' | 'accounts' | 'goals' | 'month'
// the tab also lives in the address (?aba=metas), so the Goals page can open it
const SLUG: Record<Tab, string> = { summary: 'resumo', entries: 'extrato', subscriptions: 'assinaturas', accounts: 'contas', goals: 'metas', month: 'mes' }
// old links keep working
const ALIAS: Record<string, string> = { lancamentos: 'extrato' }

export function FinancePage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const summary = useSummary()
  const [params, setParams] = useSearchParams()
  const tab = (Object.keys(SLUG) as Tab[]).find((k) => SLUG[k] === (ALIAS[params.get('aba') ?? ''] ?? params.get('aba'))) ?? 'summary'
  const setTab = (v: Tab) => setParams(v === 'summary' ? {} : { aba: SLUG[v] }, { replace: true })
  const [note, setNote] = useState<string | null>(null)
  const level = data?.finance

  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 4500); return () => clearTimeout(id) }, [note])
  const onReward = (r: FinReward, extra?: string) => {
    const line = r.tokens > 0 || r.xp > 0 ? t('finance.rewardLine', { tokens: r.tokens, xp: r.xp }) : ''
    const text = [extra, line].filter(Boolean).join(' · ')
    if (text) setNote(text)
    if (extra) feedback('goal'); else if (line) feedback('reward')
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader module="finance" icon={Wallet} name={t('modules.finance.name')} tagline={t('modules.finance.tagline')} color="var(--mod-finance)" level={level} />
      <Segmented<Tab> label={t('modules.finance.name')} value={tab} onChange={setTab}
        options={[
          { value: 'summary', label: t('finance.tabs.summary') }, { value: 'entries', label: t('finance.tabs.entries') },
          { value: 'subscriptions', label: t('finance.tabs.subscriptions') },
          { value: 'accounts', label: t('finance.tabs.accounts') }, { value: 'goals', label: t('finance.tabs.goals') },
          { value: 'month', label: t('finance.tabs.month') },
        ]} />
      <styled.div role="status" aria-live="polite" className="reward-note">{note && <Badge tone="positive" pulse>{note}</Badge>}</styled.div>
      <div key={tab} className="tab-in">
        {tab === 'summary' && <SummaryTab />}
        {tab === 'entries' && <EntriesTab onReward={(r) => onReward(r)} />}
        {tab === 'subscriptions' && <SubscriptionsTab />}
        {tab === 'accounts' && <AccountsTab />}
        {tab === 'month' && (
          <Card>
            <Eyebrow mb="2">{t('finance.monthRule.title')}</Eyebrow>
            <Muted mb="4">{t('finance.monthRule.hint')}</Muted>
            <MonthRuleSection />
          </Card>
        )}
        {tab === 'month' && <styled.div mt="4"><PaySection /></styled.div>}
        {tab === 'goals' && <GoalsTab primary={summary.data?.primaryCurrency ?? 'BRL'} onReward={onReward} />}
      </div>
    </styled.div>
  )
}
