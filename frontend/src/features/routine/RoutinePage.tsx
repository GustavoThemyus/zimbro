import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ListChecks } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { api } from '../../lib/api'
import type { FinReward, Gamification } from '../../lib/types'
import { Badge, Segmented } from '../../components/ui'
import { TasksTab } from './TasksTab'
import { TodayTab } from './TodayTab'
import { WeekTab } from './WeekTab'

type Tab = 'today' | 'tasks' | 'week'

export function RoutinePage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [tab, setTab] = useState<Tab>('today')
  const [note, setNote] = useState<string | null>(null)
  const level = data?.routine
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 4500); return () => clearTimeout(id) }, [note])
  const onReward = (r: FinReward) => { if (r.tokens > 0 || r.xp > 0) setNote(t('finance.rewardLine', { tokens: r.tokens, xp: r.xp })) }

  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader icon={ListChecks} name={t('modules.routine.name')} tagline={t('modules.routine.tagline')} color="var(--mod-routine)" iconColor="var(--colors-gray-12)" level={level} />
      <Segmented<Tab> label={t('modules.routine.name')} value={tab} onChange={setTab}
        options={[{ value: 'today', label: t('routine.tabs.today') }, { value: 'tasks', label: t('routine.tabs.tasks') }, { value: 'week', label: t('routine.tabs.week') }]} />
      <styled.div role="status" aria-live="polite" className="reward-note">{note && <Badge tone="positive" pulse>{note}</Badge>}</styled.div>
      <div key={tab} className="tab-in">
        {tab === 'today' && <TodayTab onReward={onReward} />}
        {tab === 'tasks' && <TasksTab onReward={onReward} />}
        {tab === 'week' && <WeekTab />}
      </div>
    </styled.div>
  )
}
