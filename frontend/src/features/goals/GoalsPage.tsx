import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Flag, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { GridSkeleton } from '../../components/skeletons'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { CardGrid } from '../../components/layout/TwoCol'
import { Badge, Button, Chip, EmptyState, Sheet } from '../../components/ui'
import { api } from '../../lib/api'
import type { Gamification, GoalArea } from '../../lib/types'
import { useGoalAct, useLifeGoals } from './common'
import { LifeGoalCard } from './GoalCard'
import { GoalSheet } from './GoalSheet'
import { areasInUse, orderGoals } from './goalMath'
import { useRewardNote } from './useRewardNote'


/** Every goal in one place, savings goals of Finance included (their money part). Not a tab: reached from Home and More. */
export function GoalsPage() {
  const { t } = useTranslation()
  const gam = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const life = useLifeGoals()
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<GoalArea | 'all'>('all')
  const { note, show } = useRewardNote()
  // the sheet follows the address (?meta=<id> or ?meta=nova), so Home can open a goal or a new one directly
  const open = params.get('meta')
  const setOpen = (v: string | null) => setParams(v ? { meta: v } : {}, { replace: true })
  const editing = open && open !== 'nova' ? life.data?.find((g) => g.id === open) ?? null : null

  // the area filter shows with two or more areas in use; an area no longer in use falls back to all
  const areas = areasInUse(life.data ?? [])
  const area = filter !== 'all' && areas.includes(filter) ? filter : 'all'
  const list = useMemo(() => orderGoals(life.data ?? []).filter((g) => area === 'all' || g.areas.includes(area)), [life.data, area])

  const goalAct = useGoalAct(show)

  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <ModuleHeader module="quest" icon={Flag} name={t('goals.title')} tagline={t('goals.tagline')} color="var(--accent)" iconColor="var(--colors-gray-12)" level={gam.data?.global} />
      {areas.length > 1 && (
        <styled.div display="flex" gap="2" overflowX="auto" pb="1" role="radiogroup" aria-label={t('goals.area.filter')}>
          {(['all', ...areas] as (GoalArea | 'all')[]).map((a) => (
            <Chip key={a} role="radio" aria-checked={area === a} active={area === a} onClick={() => setFilter(a)} flexShrink="0">{a === 'all' ? t('goals.filter.all') : t(`goals.area.${a}`)}</Chip>
          ))}
        </styled.div>
      )}
      <styled.div role="status" aria-live="polite" className="reward-note">{note && (note.taken ? <Badge>{note.text}</Badge> : <Badge tone="positive" pulse>{note.text}</Badge>)}</styled.div>
      {list.length > 0 && <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setOpen('nova')}>{t('goals.new')}</Button>}
      {life.isPending ? <GridSkeleton cards={4} h="220px" /> : list.length === 0 ? (
        <EmptyState icon={Flag} action={<Button variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setOpen('nova')}>{t('goals.new')}</Button>}>
          {area === 'all' ? <><strong>{t('goals.empty')}</strong><br />{t('goals.emptyHelp')}</> : t('goals.emptyFilter')}
        </EmptyState>
      ) : (
        <CardGrid>
          {list.map((g) => (
            <LifeGoalCard key={g.id} goal={g} onOpen={() => setOpen(g.id)} onCheck={(sid, done) => goalAct.check(g, sid, done)} onNumber={(v) => goalAct.number(g, v)} />
          ))}
        </CardGrid>
      )}
      <Sheet open={open === 'nova' || !!editing} onClose={() => setOpen(null)} title={editing ? editing.name : t('goals.new')}>
        <GoalSheet key={editing?.id ?? 'new'} goal={editing} onDone={() => setOpen(null)} onChange={show} />
      </Sheet>
    </styled.div>
  )
}
