import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ListChecks } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { FinReward, Gamification } from '../../lib/types'
import { Badge, Card, Display, Eyebrow, IconRing, Muted, ProgressBar, Segmented, Stat } from '../../components/ui'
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
    <styled.div display="flex" flexDirection="column" gap="4" maxW="720px">
      <styled.div display="flex" alignItems="center" gap="4">
        <IconRing icon={ListChecks} size={48} />
        <div>
          <Display>{t('modules.routine.name')}</Display>
          <Muted>{t('modules.routine.tagline')}</Muted>
        </div>
      </styled.div>
      <Card tone="light">
        <Eyebrow mb="4" color="fg.highlightMuted">{t('home.level')}</Eyebrow>
        <Stat tone="light" value={level?.level ?? 1} label={t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })} />
        <styled.div mt="4"><ProgressBar onLight label={t('home.level')} value={level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0} /></styled.div>
      </Card>
      <Segmented<Tab> label={t('modules.routine.name')} value={tab} onChange={setTab}
        options={[{ value: 'today', label: t('routine.tabs.today') }, { value: 'tasks', label: t('routine.tabs.tasks') }, { value: 'week', label: t('routine.tabs.week') }]} />
      {note && <styled.div role="status" display="flex" justifyContent="center"><Badge tone="positive" pulse>{note}</Badge></styled.div>}
      {tab === 'today' && <TodayTab onReward={onReward} />}
      {tab === 'tasks' && <TasksTab onReward={onReward} />}
      {tab === 'week' && <WeekTab />}
    </styled.div>
  )
}
