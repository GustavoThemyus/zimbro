import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { BarChart, LineChart, RadarChart } from '../../components/charts/Charts'
import { Card, Eyebrow, Muted, Segmented, Skeleton } from '../../components/ui'
import { api } from '../../lib/api'
import { mask, useHideValues } from '../../lib/hideValues'
import { formatMoney } from '../../lib/money'

type Period = 'month' | 'quarter' | 'semester' | 'year'
const PERIODS: Period[] = ['month', 'quarter', 'semester', 'year']
interface Span { start: string; end: string }
interface MoneySeries { step: number; points: (Span & { income: number; expense: number; balance: number })[] }
interface RoutineSeries { step: number; points: (Span & { value: number })[]; byWeekday: number[] }
interface TrainingSeries { step: number; points: (Span & { sessions: number; minutes: number; sets: number })[]; muscles: Record<string, number> }
interface Balance { finance: number; routine: number; training: number; closing: number }

const useStat = <T,>(path: string) => useQuery({ queryKey: ['stats', path], queryFn: () => api<T>(`/api/stats/${path}`), staleTime: 5 * 60_000, placeholderData: keepPreviousData })

/** The chosen period of one chart, remembered on this device. */
function usePeriod(chart: string) {
  const key = `zimbro.period.${chart}`
  const [p, setP] = useState<Period>(() => {
    const v = localStorage.getItem(key) as Period | null
    return v && PERIODS.includes(v) ? v : 'month'
  })
  return [p, (v: Period) => { localStorage.setItem(key, v); setP(v) }] as const
}

function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { t } = useTranslation()
  return <Segmented<Period> label={t('charts.period.label')} value={value} onChange={onChange} options={PERIODS.map((p) => ({ value: p, label: t(`charts.period.${p}`) }))} />
}

/** Axis label = last day of the point; tooltip = the day, or the range of days the point groups. */
function useSpanLabels() {
  const { i18n } = useTranslation()
  const d = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString(i18n.language, o).replace('.', '')
  const axis = (s: Span) => d(s.end, { day: 'numeric', month: 'numeric' })
  const tip = (s: Span) => (s.start === s.end ? d(s.end, { day: 'numeric', month: 'short' }) : `${d(s.start, { day: 'numeric', month: 'short' })} – ${d(s.end, { day: 'numeric', month: 'short' })}`)
  return { axis, tip }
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

/** Card header: title and, when there is one, the chart's own switch; the period picker sits under it. */
function ChartHead({ title, children, period, onPeriod }: { title: string; children?: React.ReactNode; period: Period; onPeriod: (p: Period) => void }) {
  return (
    <styled.div display="flex" flexDirection="column" gap="3" mb="4">
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
        <Eyebrow dash>{title}</Eyebrow>
        {children && <styled.div minW="200px">{children}</styled.div>}
      </styled.div>
      <PeriodPicker value={period} onChange={onPeriod} />
    </styled.div>
  )
}

export function FinanceTrendCard({ currency }: { currency: string }) {
  const { t } = useTranslation()
  const [period, setPeriod] = usePeriod('finance')
  const { data, isPlaceholderData } = useStat<MoneySeries>(`finance/series?period=${period}`)
  const [view, setView] = useState<'balance' | 'flow'>('balance')
  const lab = useSpanLabels()
  const { axis, full } = useCompact(currency)
  const pts = data?.points ?? []
  const hasData = pts.some((m) => m.income || m.expense || m.balance)
  return (
    <Card>
      <ChartHead title={t('charts.financeTitle')} period={period} onPeriod={setPeriod}>
        <Segmented<'balance' | 'flow'> label={t('charts.financeTitle')} value={view} onChange={setView}
          options={[{ value: 'balance', label: t('charts.balance') }, { value: 'flow', label: t('charts.flow') }]} />
      </ChartHead>
      <div className={isPlaceholderData ? 'chart-wait' : undefined}>
        {!data ? <ChartSkeleton /> : !hasData ? <Muted fontSize="13px">{t('charts.empty')}</Muted> : view === 'balance'
          ? <LineChart key={`b${period}`} label={t('charts.balance')} points={pts.map((m) => ({ label: lab.axis(m), tip: lab.tip(m), value: m.balance }))} format={axis} tipFormat={full} color="var(--check)" />
          : <BarChart key={`f${period}`} label={t('charts.flow')} labels={pts.map(lab.axis)} tipLabels={pts.map(lab.tip)} format={axis} tipFormat={full}
              series={[{ key: 'in', label: t('finance.income'), color: 'var(--check)' }, { key: 'out', label: t('finance.expense'), color: 'var(--colors-negative)' }]}
              values={[pts.map((m) => m.income), pts.map((m) => m.expense)]} />}
      </div>
    </Card>
  )
}

export function RoutineTrendCard() {
  const { t } = useTranslation()
  const [period, setPeriod] = usePeriod('routine')
  const { data, isPlaceholderData } = useStat<RoutineSeries>(`routine/series?period=${period}`)
  const lab = useSpanLabels()
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => t(`routine.weekday.${d}`))
  const pct = (v: number) => `${Math.round(v)}%`
  return (
    <Card>
      <ChartHead title={t('charts.routineTitle')} period={period} onPeriod={setPeriod} />
      <div className={isPlaceholderData ? 'chart-wait' : undefined}>
        {!data ? <ChartSkeleton /> : data.points.every((w) => w.value === 0)
          ? <Muted fontSize="13px">{t('charts.empty')}</Muted>
          : <>
            <LineChart key={period} label={t('charts.routineTitle')} points={data.points.map((w) => ({ label: lab.axis(w), tip: lab.tip(w), value: w.value }))} format={pct} color="var(--mod-routine)" />
            <Muted fontSize="12px" mt="5" mb="2">{t('charts.byWeekday')}</Muted>
            <BarChart key={`w${period}`} label={t('charts.byWeekday')} height={120} labels={days}
              series={[{ key: 'p', label: '%', color: 'var(--mod-routine)' }]} values={[data.byWeekday]} format={pct} />
          </>}
      </div>
    </Card>
  )
}

export function TrainingTrendCard() {
  const { t } = useTranslation()
  const [period, setPeriod] = usePeriod('training')
  const { data, isPlaceholderData } = useStat<TrainingSeries>(`training/series?period=${period}`)
  const lab = useSpanLabels()
  const [metric, setMetric] = useState<'minutes' | 'sessions'>('minutes')
  const muscles = Object.entries(data?.muscles ?? {})
  return (
    <>
      <Card>
        <ChartHead title={t('charts.trainingTitle')} period={period} onPeriod={setPeriod}>
          <Segmented<'minutes' | 'sessions'> label={t('charts.trainingTitle')} value={metric} onChange={setMetric}
            options={[{ value: 'minutes', label: t('charts.minutes') }, { value: 'sessions', label: t('charts.sessions') }]} />
        </ChartHead>
        <div className={isPlaceholderData ? 'chart-wait' : undefined}>
          {!data ? <ChartSkeleton /> : data.points.every((w) => w.sessions === 0)
            ? <Muted fontSize="13px">{t('charts.empty')}</Muted>
            : <BarChart key={`${metric}${period}`} label={t(`charts.${metric}`)} labels={data.points.map(lab.axis)} tipLabels={data.points.map(lab.tip)}
                series={[{ key: metric, label: t(`charts.${metric}`), color: 'var(--mod-training)' }]} values={[data.points.map((w) => w[metric])]} />}
        </div>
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
