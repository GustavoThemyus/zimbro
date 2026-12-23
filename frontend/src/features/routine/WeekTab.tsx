import { useTranslation } from 'react-i18next'
import { Minus, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { RoutineTrendCard } from '../stats/StatCards'
import { WeekSkeleton } from '../../components/skeletons'
import { api } from '../../lib/api'
import { Button, Card, Eyebrow, Muted } from '../../components/ui'
import { useOverview, useRefresh } from './common'

export function WeekTab() {
  const { t, i18n } = useTranslation()
  const { data } = useOverview()
  const refresh = useRefresh()
  if (!data) return <WeekSkeleton />
  const setLimit = async (n: number) => { await api('/api/routine/settings', { method: 'PUT', json: { wildcardsPerMonth: n } }); await refresh() }
  const weekday = (d: string) => new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(`${d}T12:00:00`))
  return (
    <TwoCol main={<>
      <Card>
        <Eyebrow mb="4">{t('routine.thisWeekTitle')}</Eyebrow>
        <styled.div display="grid" gridTemplateColumns="repeat(7, 1fr)" gap="2">
          {data.week.map((c) => {
            const pct = c.scheduled ? (c.done + c.skipped) / c.scheduled : 0
            const full = c.scheduled > 0 && c.done === c.scheduled
            return (
              <styled.div key={c.day} display="flex" flexDirection="column" alignItems="center" gap="2">
                <Muted fontSize="12px" style={{ textTransform: 'capitalize' }}>{weekday(c.day)}</Muted>
                <styled.div aria-label={`${c.done}/${c.scheduled}`} role="img" w="full" maxW="44px" aspectRatio="1" borderRadius="chip" display="grid" placeItems="center" fontSize="12px" className="edge-chip"
                  style={{ background: full ? 'var(--positive)' : c.excused ? 'color-mix(in srgb, var(--warning) 22%, transparent)' : pct > 0 ? `color-mix(in srgb, var(--positive) ${Math.round(pct * 55)}%, transparent)` : undefined,
                    color: full ? '#101010' : undefined, outline: c.today ? '1px solid var(--focus)' : 'none' }}>
                  {c.scheduled > 0 ? `${c.done}/${c.scheduled}` : '–'}
                </styled.div>
              </styled.div>
            )
          })}
        </styled.div>
        <Muted fontSize="13px" mt="4">{t('routine.weekHint')}</Muted>
      </Card>
      <RoutineTrendCard />
    </>
    } aside={<>
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
          <div>
            <Eyebrow>{t('routine.wildcardsPerMonth')}</Eyebrow>
            <Muted fontSize="13px" mt="1">{t('routine.wildcardsLeft', { left: data.wildcards.limit - data.wildcards.used, limit: data.wildcards.limit })}</Muted>
          </div>
          <styled.div display="flex" alignItems="center" gap="2">
            <Button size="sm" variant="outline" aria-label={t('routine.less')} icon={<Minus size={20} weight="light" aria-hidden />} onClick={() => setLimit(Math.max(0, data.wildcards.limit - 1))} disabled={data.wildcards.limit <= 0} />
            <styled.span minW="24px" textAlign="center">{data.wildcards.limit}</styled.span>
            <Button size="sm" variant="outline" aria-label={t('routine.more')} icon={<Plus size={20} weight="light" aria-hidden />} onClick={() => setLimit(Math.min(15, data.wildcards.limit + 1))} disabled={data.wildcards.limit >= 15} />
          </styled.div>
        </styled.div>
      </Card>
    </>} />
  )
}
