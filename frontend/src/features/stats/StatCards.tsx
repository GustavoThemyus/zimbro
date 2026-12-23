import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { BarChart, LineChart, RadarChart } from '../../components/charts/Charts'
import { Card, Eyebrow, Muted, Segmented, Skeleton } from '../../components/ui'
import { api } from '../../lib/api'
import { mask, useHideValues } from '../../lib/hideValues'
import { formatMoney } from '../../lib/money'

interface MonthPoint { month: string; income: number; expense: number; balance: number }
interface RoutineStats { weeks: { weekStart: string; value: number }[]; byWeekday: number[] }
interface TrainingStats { weeks: { weekStart: string; sessions: number; minutes: number; sets: number }[]; muscles: Record<string, number> }
interface Balance { finance: number; routine: number; training: number; closing: number }

const useStat = <T,>(path: string) => useQuery({ queryKey: ['stats', path], queryFn: () => api<T>(`/api/stats/${path}`), staleTime: 5 * 60_000 })

function useLabels() {
  const { i18n } = useTranslation()
  const month = (ym: string) => new Date(`${ym}-15T12:00:00`).toLocaleDateString(i18n.language, { month: 'short' }).replace('.', '')
  const week = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'numeric' })
  return { month, week }
}

/** Compact money for axis labels: 1,2 mil / 1.2k. */
function useCompact(currency: string) {
  const { i18n } = useTranslation()
  const [hidden] = useHideValues()
  const axis = (v: number) => (hidden ? '' : new Intl.NumberFormat(i18n.language, { notation: 'compact', maximumFractionDigits: 1 }).format(v))
  const full = (v: number) => String(mask(hidden, formatMoney(v, currency, i18n.language)))
  return { axis, full }
}

const ChartSkeleton = () => <Skeleton h="180px" radius="12px" />

export function FinanceTrendCard({ currency }: { currency: string }) {
  const { t } = useTranslation()
  const { data } = useStat<MonthPoint[]>('finance?months=12')
  const [view, setView] = useState<'balance' | 'flow'>('balance')
  const { month } = useLabels()
  const { axis, full } = useCompact(currency)
  const fmt = (v: number) => full(v)
  const hasData = data?.some((m) => m.income || m.expense)
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="4" flexWrap="wrap">
        <Eyebrow dash>{t('charts.financeTitle')}</Eyebrow>
        <styled.div minW="200px"><Segmented<'balance' | 'flow'> label={t('charts.financeTitle')} value={view} onChange={setView}
          options={[{ value: 'balance', label: t('charts.balance') }, { value: 'flow', label: t('charts.flow') }]} /></styled.div>
      </styled.div>
      {!data ? <ChartSkeleton /> : !hasData ? <Muted fontSize="13px">{t('charts.empty')}</Muted> : view === 'balance'
        ? <LineChart key="b" label={t('charts.balance')} points={data.map((m) => ({ label: month(m.month), value: m.balance }))} format={axis} tipFormat={fmt} color="var(--mod-finance)" />
        : <BarChart key="f" label={t('charts.flow')} labels={data.map((m) => month(m.month))} format={axis} tipFormat={fmt}
            series={[{ key: 'in', label: t('finance.income'), color: 'var(--colors-positive)' }, { key: 'out', label: t('finance.expense'), color: 'var(--colors-negative)' }]}
            values={[data.map((m) => m.income), data.map((m) => m.expense)]} />}
    </Card>
  )
}

export function RoutineTrendCard() {
  const { t } = useTranslation()
  const { data } = useStat<RoutineStats>('routine?weeks=12')
  const { week } = useLabels()
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => t(`routine.weekday.${d}`))
  return (
    <Card>
      <Eyebrow dash mb="4">{t('charts.routineTitle')}</Eyebrow>
      {!data ? <ChartSkeleton /> : data.weeks.every((w) => w.value === 0)
        ? <Muted fontSize="13px">{t('charts.empty')}</Muted>
        : <>
          <LineChart label={t('charts.routineTitle')} points={data.weeks.map((w) => ({ label: week(w.weekStart), value: w.value }))} format={(v) => `${Math.round(v)}%`} color="var(--mod-routine)" />
          <Muted fontSize="12px" mt="5" mb="2">{t('charts.byWeekday')}</Muted>
          <BarChart label={t('charts.byWeekday')} height={120} labels={days}
            series={[{ key: 'p', label: '%', color: 'var(--mod-routine)' }]} values={[data.byWeekday]} format={(v) => `${Math.round(v)}%`} />
        </>}
    </Card>
  )
}

export function TrainingTrendCard() {
  const { t } = useTranslation()
  const { data } = useStat<TrainingStats>('training?weeks=12')
  const { week } = useLabels()
  const [metric, setMetric] = useState<'minutes' | 'sessions'>('minutes')
  const muscles = Object.entries(data?.muscles ?? {})
  return (
    <>
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="4" flexWrap="wrap">
          <Eyebrow dash>{t('charts.trainingTitle')}</Eyebrow>
          <styled.div minW="200px"><Segmented<'minutes' | 'sessions'> label={t('charts.trainingTitle')} value={metric} onChange={setMetric}
            options={[{ value: 'minutes', label: t('charts.minutes') }, { value: 'sessions', label: t('charts.sessions') }]} /></styled.div>
        </styled.div>
        {!data ? <ChartSkeleton /> : data.weeks.every((w) => w.sessions === 0)
          ? <Muted fontSize="13px">{t('charts.empty')}</Muted>
          : <BarChart key={metric} label={t(`charts.${metric}`)} labels={data.weeks.map((w) => week(w.weekStart))}
              series={[{ key: metric, label: t(`charts.${metric}`), color: 'var(--mod-training)' }]} values={[data.weeks.map((w) => w[metric])]} />}
      </Card>
      {muscles.length >= 3 && (
        <Card>
          <Eyebrow dash mb="2">{t('charts.musclesTitle')}</Eyebrow>
          <RadarChart label={t('charts.musclesTitle')} max={Math.max(...muscles.map(([, v]) => v))}
            axes={muscles.map(([k, v]) => ({ label: t(`muscles.${k}`), value: v }))} format={(v) => t('charts.sets', { n: Math.round(v) })} color="var(--mod-training)" />
        </Card>
      )}
    </>
  )
}

export function BalanceRadarCard() {
  const { t } = useTranslation()
  const { data } = useStat<Balance>('balance')
  return (
    <Card>
      <Eyebrow dash mb="1">{t('charts.balanceTitle')}</Eyebrow>
      <Muted fontSize="13px" mb="2">{t('charts.balanceHelp')}</Muted>
      {!data ? <ChartSkeleton /> : (
        <RadarChart maxSize={280} label={t('charts.balanceTitle')} format={(v) => `${Math.round(v)}%`}
          axes={[
            { label: t('charts.axis.finance'), value: data.finance },
            { label: t('charts.axis.routine'), value: data.routine },
            { label: t('charts.axis.training'), value: data.training },
            { label: t('charts.axis.closing'), value: data.closing },
          ]} />
      )}
    </Card>
  )
}
