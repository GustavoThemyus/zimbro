import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Barbell } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { api } from '../../lib/api'
import type { Gamification, TrResult } from '../../lib/types'
import { Badge, Segmented } from '../../components/ui'
import { LogTab } from './LogTab'
import { ProgressTab } from './ProgressTab'
import { RoutinesTab } from './RoutinesTab'
import { TechniquesTab } from './TechniquesTab'

type Tab = 'log' | 'progress' | 'routines' | 'techniques'
// the tab also lives in the address (?aba=tecnicas), like Finance and Routine, so a link can open it
const SLUG: Record<Tab, string> = { log: 'registrar', progress: 'progresso', routines: 'rotinas', techniques: 'tecnicas' }

export function TrainingPage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [params, setParams] = useSearchParams()
  const tab = (Object.keys(SLUG) as Tab[]).find((k) => SLUG[k] === params.get('aba')) ?? 'log'
  const setTab = (v: Tab) => setParams(v === 'log' ? {} : { aba: SLUG[v] }, { replace: true })
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 5000); return () => clearTimeout(id) }, [note])
  const onResult = (r: TrResult) => {
    const parts = [r.records.length ? t('training.record', { names: r.records.join(', ') }) : '', r.reward.tokens > 0 || r.reward.xp > 0 ? t('finance.rewardLine', { tokens: r.reward.tokens, xp: r.reward.xp }) : ''].filter(Boolean)
    setNote(parts.length ? parts.join(' · ') : t('training.saved'))
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader module="forge" icon={Barbell} name={t('modules.training.name')} tagline={t('modules.training.tagline')} color="var(--mod-training)"
        levels={[{ label: t('levels.gym'), color: 'var(--mod-training)', level: data?.training }, { label: t('levels.bjj'), color: 'var(--mod-bjj)', level: data?.bjj }]} />
      <Segmented<Tab> label={t('modules.training.name')} value={tab} onChange={setTab}
        options={[{ value: 'log', label: t('training.tabs.log') }, { value: 'progress', label: t('training.tabs.progress') }, { value: 'routines', label: t('training.tabs.routines') }, { value: 'techniques', label: t('training.tabs.techniques') }]} />
      <styled.div role="status" aria-live="polite" className="reward-note">{note && <Badge tone="positive" pulse>{note}</Badge>}</styled.div>
      <div key={tab} className="tab-in">
        {tab === 'log' && <LogTab onResult={onResult} />}
        {tab === 'progress' && <ProgressTab />}
        {tab === 'routines' && <RoutinesTab />}
        {tab === 'techniques' && <TechniquesTab />}
      </div>
    </styled.div>
  )
}
