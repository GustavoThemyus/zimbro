import { useEffect, useState } from 'react'
import { feedback } from '../progression/feedback'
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
import { AppointmentsTab } from './AppointmentsTab'
import { PrayerTab } from '../prayer/PrayerTab'
import { ReadingTab } from '../reading/ReadingTab'
import { useSearchParams } from 'react-router-dom'

type Tab = 'today' | 'tasks' | 'appointments' | 'prayer' | 'reading' | 'week'
// the tab also lives in the address (?aba=agenda), so reminders can open it; old links with ?aba=compromissos still land there
const SLUG: Record<Tab, string> = { today: 'hoje', tasks: 'tarefas', appointments: 'agenda', prayer: 'oracao', reading: 'leitura', week: 'semana' }

export function RoutinePage() {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') === 'compromissos' ? 'agenda' : params.get('aba')
  const tab = ((Object.keys(SLUG) as Tab[]).find((k) => SLUG[k] === aba) ?? 'today')
  const setTab = (v: Tab) => setParams(v === 'today' ? {} : { aba: SLUG[v] }, { replace: true })
  const [note, setNote] = useState<string | null>(null)
  const level = data?.routine
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(null), 4500); return () => clearTimeout(id) }, [note])
  const [taken, setTaken] = useState(false)
  // a positive reward is celebrated; undoing something shows, quietly, what went back
  const onReward = (r: FinReward) => {
    if (r.tokens > 0 || r.xp > 0) { setTaken(false); setNote(t('finance.rewardLine', { tokens: r.tokens, xp: r.xp })); feedback('reward') }
    else if (r.tokens < 0 || r.xp < 0) { setTaken(true); setNote(t('routine.takenBack', { tokens: -r.tokens, xp: -r.xp })) }
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader module="central" icon={ListChecks} name={t('modules.routine.name')} tagline={t('modules.routine.tagline')} color="var(--mod-routine)" iconColor="var(--colors-gray-12)" level={level} />
      <Segmented<Tab> label={t('modules.routine.name')} value={tab} onChange={setTab}
        options={[{ value: 'today', label: t('routine.tabs.today') }, { value: 'tasks', label: t('routine.tabs.tasks') }, { value: 'appointments', label: t('routine.tabs.appointments') }, { value: 'prayer', label: t('routine.tabs.prayer') }, { value: 'reading', label: t('routine.tabs.reading') }, { value: 'week', label: t('routine.tabs.week') }]} />
      <styled.div role="status" aria-live="polite" className="reward-note">{note && (taken ? <Badge>{note}</Badge> : <Badge tone="positive" pulse>{note}</Badge>)}</styled.div>
      <div key={tab} className="tab-in">
        {tab === 'today' && <TodayTab onReward={onReward} onOpenAppointments={() => setTab('appointments')} />}
        {tab === 'tasks' && <TasksTab onReward={onReward} />}
        {tab === 'appointments' && <AppointmentsTab onReward={onReward} />}
        {tab === 'prayer' && <PrayerTab onReward={onReward} />}
        {tab === 'reading' && <ReadingTab onReward={onReward} />}
        {tab === 'week' && <WeekTab />}
      </div>
    </styled.div>
  )
}
