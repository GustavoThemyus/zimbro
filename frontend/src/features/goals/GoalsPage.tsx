import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Flag, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { GridSkeleton } from '../../components/skeletons'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { CardGrid } from '../../components/layout/TwoCol'
import { Badge, Button, EmptyState, Segmented, Sheet } from '../../components/ui'
import { api } from '../../lib/api'
import type { Gamification } from '../../lib/types'
import { useGoals } from '../finance/common'
import { useGoalAct, useLifeGoals } from './common'
import { FinanceGoalCard, LifeGoalCard } from './GoalCard'
import { GoalSheet } from './GoalSheet'
import { orderGoals } from './goalMath'
import { useRewardNote } from './useRewardNote'

type Filter = 'all' | 'PERSONAL' | 'PROFESSIONAL' | 'FINANCE'

/** Every goal in one place: personal, professional and the financial ones (edited in Finance). Not a tab: reached from Home and More. */
export function GoalsPage() {
  const { t } = useTranslation()
  const gam = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const life = useLifeGoals()
  const fin = useGoals()
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>('all')
  const { note, show } = useRewardNote()
  // the sheet follows the address (?meta=<id> or ?meta=nova), so Home can open a goal or a new one directly
  const open = params.get('meta')
  const setOpen = (v: string | null) => setParams(v ? { meta: v } : {}, { replace: true })
  const editing = open && open !== 'nova' ? life.data?.find((g) => g.id === open) ?? null : null

  const list = useMemo(() => orderGoals(life.data ?? [], fin.data ?? []).filter((x) =>
    filter === 'all' || (filter === 'FINANCE' ? x.kind === 'finance' : x.kind === 'life' && x.goal.area === filter)), [life.data, fin.data, filter])

  const goalAct = useGoalAct(show)

  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader module="quest" icon={Flag} name={t('goals.title')} tagline={t('goals.tagline')} color="var(--accent)" iconColor="var(--colors-gray-12)" level={gam.data?.global} />
      <Segmented<Filter> label={t('goals.title')} value={filter} onChange={setFilter}
        options={(['all', 'PERSONAL', 'PROFESSIONAL', 'FINANCE'] as Filter[]).map((f) => ({ value: f, label: t(`goals.filter.${f}`) }))} />
      <styled.div role="status" aria-live="polite" className="reward-note">{note && (note.taken ? <Badge>{note.text}</Badge> : <Badge tone="positive" pulse>{note.text}</Badge>)}</styled.div>
      {list.length > 0 && <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setOpen('nova')}>{t('goals.new')}</Button>}
      {life.isPending || fin.isPending ? <GridSkeleton cards={4} h="220px" /> : list.length === 0 ? (
        <EmptyState icon={Flag} action={filter === 'FINANCE' ? undefined : <Button variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setOpen('nova')}>{t('goals.new')}</Button>}>
          {filter === 'all' ? <><strong>{t('goals.empty')}</strong><br />{t('goals.emptyHelp')}</> : t('goals.emptyFilter')}
        </EmptyState>
      ) : (
        <CardGrid>
          {list.map((x) => x.kind === 'finance' ? <FinanceGoalCard key={`f-${x.goal.id}`} goal={x.goal} /> : (
            <LifeGoalCard key={x.goal.id} goal={x.goal} onOpen={() => setOpen(x.goal.id)}
              onCheck={(sid, done) => goalAct.check(x.goal, sid, done)} onNumber={(v) => goalAct.number(x.goal, v)} />
          ))}
        </CardGrid>
      )}
      <Sheet open={open === 'nova' || !!editing} onClose={() => setOpen(null)} title={editing ? editing.name : t('goals.new')}>
        <GoalSheet key={editing?.id ?? 'new'} goal={editing} onDone={() => setOpen(null)} onChange={show} />
      </Sheet>
    </styled.div>
  )
}
