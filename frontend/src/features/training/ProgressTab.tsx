import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ClockCounterClockwise, Fire, Minus, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { TrainingTrendCard } from '../stats/StatCards'
import { useConfirm } from '../../components/ui/Confirm'
import { ListSkeleton, WeekSkeleton } from '../../components/skeletons'
import { api } from '../../lib/api'
import { optimistic, without } from '../../lib/optimistic'
import type { Belt, TrHistory, TrSession } from '../../lib/types'
import { Badge, Button, Card, Eyebrow, Muted, NativeSelect, EmptyState } from '../../components/ui'
import { AiInsightCard } from '../ai/ai'
import { useExercises, useOverview, useRefresh } from './common'
import { BodyMap } from '../../components/body/BodyMap'
import { MuscleEditorSheet } from './MuscleEditor'

const BELT_COLORS: Record<Belt, string> = { WHITE: '#e8e6e3', BLUE: '#4a7bd0', PURPLE: '#8a5cc7', BROWN: '#8b5a3c', BLACK: '#2b2b2b' }
const BELTS: Belt[] = ['WHITE', 'BLUE', 'PURPLE', 'BROWN', 'BLACK']

function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return null
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1
  const d = points.map((p, i) => `${(i / (points.length - 1)) * 280 + 10},${60 - ((p - min) / span) * 50}`).join(' ')
  return <svg viewBox="0 0 300 70" width="100%" role="img" aria-label={points.join(', ')}><polyline points={d} fill="none" stroke="var(--positive)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /></svg>
}

export function ProgressTab() {
  const { t, i18n } = useTranslation()
  const confirm = useConfirm()
  const { data } = useOverview()
  const exercises = useExercises().data ?? []
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [exId, setExId] = useState('')
  const [editMuscles, setEditMuscles] = useState(false)
  const hist = useQuery({ queryKey: ['training', 'history', exId], enabled: !!exId, queryFn: () => api<TrHistory>(`/api/training/exercises/${exId}/history`) })
  const selected = exercises.find((e) => e.id === exId)
  if (!data) return <styled.div display="flex" flexDirection="column" gap="4"><WeekSkeleton /><ListSkeleton rows={3} end="value" /></styled.div>
  const s = data.settings
  const save = async (patch: Partial<typeof s>) => { await api('/api/training/settings', { method: 'PUT', json: { ...s, ...patch } }); await refresh() }
  const weekday = (d: string) => new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(`${d}T12:00:00`))
  const fmt = (d: string) => new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: 'short' }).format(new Date(`${d}T12:00:00`))
  const remove = async (x: TrSession) => { if (!(await confirm(t('training.deleteSessionConfirm')))) return; if (await optimistic(qc, [without(['training'], x.id)], () => api(`/api/training/sessions/${x.id}`, { method: 'DELETE' }).then(() => true))) void refresh() }
  const label = (x: TrSession) => x.kind === 'BJJ' ? `${t('training.kinds.BJJ')}${x.bjjType ? ` · ${t(`training.bjj.${x.bjjType}`)}` : ''}` : x.kind === 'STRENGTH' ? (x.name || t('training.kinds.STRENGTH')) : (x.name || t('training.kinds.OTHER'))

  return (
    <TwoCol main={<>
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="4">
          <Eyebrow>{t('training.thisWeek')}</Eyebrow>
          <Badge tone={data.weekDays >= s.weeklyGoal ? 'positive' : 'muted'}>{data.weekDays}/{s.weeklyGoal}</Badge>
        </styled.div>
        <styled.div display="grid" gridTemplateColumns="repeat(7, 1fr)" gap="2">
          {data.week.map((c) => (
            <styled.div key={c.day} display="flex" flexDirection="column" alignItems="center" gap="2">
              <Muted fontSize="12px" style={{ textTransform: 'capitalize' }}>{weekday(c.day)}</Muted>
              <styled.div role="img" aria-label={String(c.sessions)} w="full" maxW="44px" aspectRatio="1" borderRadius="chip" display="grid" placeItems="center" fontSize="12px" className="edge-chip"
                style={{ background: c.sessions > 0 ? 'var(--positive)' : undefined, color: c.sessions > 0 ? '#101010' : undefined, outline: c.today ? '1px solid var(--focus)' : 'none' }}>
                {c.sessions > 0 ? c.sessions : '–'}
              </styled.div>
            </styled.div>
          ))}
        </styled.div>
        <styled.div mt="4" display="flex" alignItems="center" gap="2" fontSize="13px" color="muted">
          <Fire size={16} weight="fill" aria-hidden style={{ color: 'var(--warning)' }} />{t('training.streakWeeks', { count: data.weekStreak })}
        </styled.div>
      </Card>
      <TrainingTrendCard />
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
          <div><Eyebrow>{t('training.weeklyGoal')}</Eyebrow><Muted fontSize="13px" mt="1">{t('training.daysPerWeek', { count: s.weeklyGoal })}</Muted></div>
          <styled.div display="flex" alignItems="center" gap="2">
            <Button size="sm" variant="outline" aria-label={t('routine.less')} icon={<Minus size={20} weight="light" aria-hidden />} disabled={s.weeklyGoal <= 1} onClick={() => save({ weeklyGoal: s.weeklyGoal - 1 })} />
            <styled.span minW="24px" textAlign="center">{s.weeklyGoal}</styled.span>
            <Button size="sm" variant="outline" aria-label={t('routine.more')} icon={<Plus size={20} weight="light" aria-hidden />} disabled={s.weeklyGoal >= 7} onClick={() => save({ weeklyGoal: s.weeklyGoal + 1 })} />
          </styled.div>
        </styled.div>
      </Card>
      <Card>
        <Eyebrow mb="2">{t('training.recent')}</Eyebrow>
        {data.recent.length === 0 ? <EmptyState icon={ClockCounterClockwise}>{t('training.recentEmpty')}</EmptyState> : data.recent.map((x) => (
          <styled.div key={x.id} display="flex" alignItems="center" gap="3" py="2">
            <styled.div flex="1" minW="0">
              <styled.p fontSize="15px" truncate>{label(x)}</styled.p>
              <Muted fontSize="12px">{fmt(x.day)}{x.durationMin ? ` · ${x.durationMin} min` : ''}{x.sets.length ? ` · ${x.sets.length} ${t('training.setsWord')}` : ''}{x.source === 'CLOSING' ? ` · ${t('training.fromClosing')}` : ''}</Muted>
            </styled.div>
            <styled.button type="button" aria-label={t('finance.delete')} onClick={() => remove(x)} bg="transparent" borderWidth="0" cursor="pointer" color="muted"><Trash size={20} weight="light" aria-hidden /></styled.button>
          </styled.div>
        ))}
      </Card>
    </>} aside={<>
      <AiInsightCard module="TRAINING" />
      <Card>
        <Eyebrow mb="3">{t('training.belt')}</Eyebrow>
        <styled.div display="flex" alignItems="center" gap="3" mb="3">
          <styled.div aria-hidden w="72px" h="14px" borderRadius="chip" style={{ background: BELT_COLORS[s.belt], boxShadow: 'inset -22px 0 0 #1a1a1a' }} />
          <Muted fontSize="13px">{t(`training.belts.${s.belt}`)} · {t('training.stripes', { count: s.stripes })}</Muted>
        </styled.div>
        <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="2">
          <NativeSelect aria-label={t('training.belt')} value={s.belt} onChange={(e) => save({ belt: e.target.value as Belt })}>{BELTS.map((b) => <option key={b} value={b}>{t(`training.belts.${b}`)}</option>)}</NativeSelect>
          <NativeSelect aria-label={t('training.stripesLabel')} value={s.stripes} onChange={(e) => save({ stripes: Number(e.target.value) })}>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{t('training.stripes', { count: n })}</option>)}</NativeSelect>
        </styled.div>
      </Card>
      <Card>
        <Eyebrow mb="3">{t('training.exerciseProgress')}</Eyebrow>
        {exercises.length === 0 ? <Muted>{t('training.noExercisesYet')}</Muted> : (
          <>
            <NativeSelect aria-label={t('training.exerciseProgress')} value={exId} onChange={(e) => setExId(e.target.value)}>
              <option value="">{t('training.pickExercise')}</option>
              {exercises.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </NativeSelect>
            {hist.data && (
              <styled.div mt="3">
                <Spark points={hist.data.points.map((p) => p.best)} />
                <Muted fontSize="13px">{t('training.bestEstimate', { value: Math.max(0, ...hist.data.points.map((p) => p.best)).toFixed(1) })}</Muted>
              </styled.div>
            )}
            {selected && (
              <styled.div mt="4" display="flex" flexDirection="column" alignItems="center" gap="3">
                <BodyMap primary={selected.primary} secondary={selected.secondary} width="min(100%, 240px)" />
                <Muted fontSize="12px" textAlign="center">{selected.primary.length ? t('muscles.mainly', { list: selected.primary.map((m) => t(`muscles.${m}`)).join(', ') }) : t('muscles.unknown')}</Muted>
                <Button size="sm" variant="outline" onClick={() => setEditMuscles(true)}>{t('muscles.adjust')}</Button>
              </styled.div>
            )}
            <MuscleEditorSheet exercise={editMuscles && selected ? selected : null} onClose={() => setEditMuscles(false)} />
          </>
        )}
      </Card>
    </>} />
  )
}
