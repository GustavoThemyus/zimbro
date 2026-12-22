import { Barbell, Coin, ListChecks, Moon, Wallet } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { api } from '../../lib/api'
import { convert, formatMoney } from '../../lib/money'
import type { Day, DayPending, Gamification, Rates } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Button, Badge, Card, Eyebrow, Greeting, IconRing, Muted, ProgressBar, Stat } from '../../components/ui'

const modules = [
  { key: 'finance', to: '/financeiro', icon: Wallet },
  { key: 'routine', to: '/rotina', icon: ListChecks },
  { key: 'training', to: '/treino', icon: Barbell },
] as const

export function HomePage() {
  const { t, i18n } = useTranslation()
  const { me } = useAuth()
  const s = me!.settings
  const g = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const day = useQuery({ queryKey: ['day', s.timezone, s.dayStartTime, s.closingTime], queryFn: () => api<Day>('/api/day'), refetchInterval: 60_000 })
  const closing = useQuery({ queryKey: ['closing-pending'], queryFn: () => api<DayPending[]>('/api/closing/pending'), refetchInterval: 60_000 })
  const pendingTopics = (closing.data ?? []).reduce((n, d) => n + d.topics.length, 0)
  const fx = useQuery({ queryKey: ['fx'], queryFn: () => api<Rates>('/api/fx'), staleTime: 10 * 60_000 })

  const lang = i18n.language
  const dateLabel = day.data
    ? new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day.data.today}T12:00:00`))
    : ''
  const lvl = g.data?.global
  const toNext = lvl ? lvl.xpForNext - lvl.xpIntoLevel : 100

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <div>
        <Eyebrow mb="3">{dateLabel || t('home.today')}</Eyebrow>
        <Greeting>{t('home.greeting', { name: me!.displayName.split(' ')[0] })}</Greeting>
      </div>

      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', lg: '1.4fr 1fr' }} gap="4">
        <Card tone="light">
          <styled.div display="flex" justifyContent="space-between" alignItems="flex-start" gap="4">
            <Stat tone="light" value={lvl?.level ?? 1} label={t('home.level')} />
            <styled.div textAlign="right">
              <styled.p fontFamily="display" fontSize="36px" lineHeight="1.05" display="inline-flex" alignItems="center" gap="2">
                <Coin size={26} weight="light" aria-hidden />{g.data?.tokens ?? 0}
              </styled.p>
              <styled.p mt="2" fontFamily="mono" fontSize="12px" textTransform="uppercase" letterSpacing="-0.02em" color="fg.highlightMuted">{t('home.tokens')}</styled.p>
            </styled.div>
          </styled.div>
          <styled.div mt="5" mb="2"><ProgressBar onLight label={t('home.level')} value={lvl ? (lvl.xpIntoLevel / lvl.xpForNext) * 100 : 0} /></styled.div>
          <styled.p fontSize="13px" color="fg.highlightMuted">{t('home.toNext', { xp: toNext })}</styled.p>
        </Card>

        <Card>
          <styled.div display="flex" alignItems="center" gap="3" mb="3">
            <IconRing icon={Moon} />
            <Eyebrow>{t('home.closingTitle')}</Eyebrow>
          </styled.div>
          {pendingTopics > 0
            ? (
              <>
                <Badge tone="muted" pulse>{t('closing.pending', { n: pendingTopics })}</Badge>
                <Link to="/fechamento" style={{ display: 'block', marginTop: 16 }}><Button variant="outline" icon={<Moon size={18} weight="light" aria-hidden />}>{t('home.closingStart')}</Button></Link>
              </>
            )
            : <Muted>{day.data?.closingDue ? t('closing.doneHelp') : t('home.closingLater', { time: (day.data?.closingTime ?? s.closingTime).slice(0, 5) })}</Muted>}
        </Card>
      </styled.div>

      <Card>
        <Eyebrow mb="4">{t('home.modules')}</Eyebrow>
        <styled.div display="flex" flexDirection="column">
          {modules.map(({ key, to, icon }, i) => {
            const l = g.data?.[key]
            return (
              <Link key={key} to={to} style={{ textDecoration: 'none' }}>
                <styled.div display="flex" alignItems="center" gap="4" py="3" minH="64px" borderTopWidth={i ? '1px' : '0'} borderColor="hairline" color="gray.12">
                  <IconRing icon={icon} />
                  <styled.div flex="1" minW="0">
                    <styled.p fontSize="15px" fontWeight="500">{t(`modules.${key}.name`)}</styled.p>
                    <styled.div mt="2"><ProgressBar label={t(`modules.${key}.name`)} value={l ? (l.xpIntoLevel / l.xpForNext) * 100 : 0} /></styled.div>
                  </styled.div>
                  <Muted fontSize="13px">{t('home.level')} {l?.level ?? 1}</Muted>
                </styled.div>
              </Link>
            )
          })}
        </styled.div>
      </Card>

      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap="4">
        <Card>
          <Eyebrow mb="4">{t('home.rates')}</Eyebrow>
          {fx.data && fx.data.rates.length > 0 ? (
            <styled.div display="flex" flexDirection="column" gap="2">
              {s.visibleCurrencies.filter((c) => c !== s.primaryCurrency).map((code) => {
                const v = convert(1, s.primaryCurrency, code, fx.data.rates)
                return (
                  <styled.div key={code} display="flex" justifyContent="space-between" alignItems="center" fontSize="sm" py="2" borderBottomWidth="1px" borderColor="hairline">
                    <styled.span color="muted" display="inline-flex" alignItems="center" gap="3"><CurrencyIcon code={code} size={24} />1 {s.primaryCurrency}</styled.span>
                    <styled.span color="gray.12">{v === null ? '—' : formatMoney(v, code, lang)}</styled.span>
                  </styled.div>
                )
              })}
              {fx.data.stale && <Muted fontSize="13px" mt="2">{t('home.ratesStale')}</Muted>}
            </styled.div>
          ) : <Muted>{t('home.ratesEmpty')}</Muted>}
        </Card>

        <Card>
          <Eyebrow mb="4">{t('home.recent')}</Eyebrow>
          {g.data && g.data.recent.length > 0 ? (
            <styled.div display="flex" flexDirection="column">
              {g.data.recent.slice(0, 6).map((e, i) => (
                <styled.div key={i} display="flex" justifyContent="space-between" gap="3" py="2.5" fontSize="sm" borderTopWidth={i ? '1px' : '0'} borderColor="hairline">
                  <styled.span color="gray.12" truncate>{e.reason}</styled.span>
                  <styled.span color={e.tokens >= 0 ? 'positive' : 'negative'} flexShrink="0">{e.tokens >= 0 ? '+' : ''}{e.tokens}</styled.span>
                </styled.div>
              ))}
            </styled.div>
          ) : <Muted>{t('home.recentEmpty')}</Muted>}
        </Card>
      </styled.div>
    </styled.div>
  )
}
