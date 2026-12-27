import { RankBadge } from '../progression/RankBadge'
import { Backpack, Barbell, CaretRight, HandFist, Coin, Gift, Medal, Storefront, Eye, EyeSlash, GearSix, ListChecks, MagnifyingGlass, Moon, Sparkle, Wallet } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { NavHint } from '../../components/NavHint'
import { UserAvatar } from '../../components/UserAvatar'
import { useAuth } from '../../app/AuthContext'
import { api } from '../../lib/api'
import { convert, formatMoney } from '../../lib/money'
import type { Day, DayPending, Gamification, Rates } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Button, Card, Eyebrow, Greeting, IconRing, Input, Muted, ProgressBar } from '../../components/ui'
import { mask, useHideValues } from '../../lib/hideValues'
import { useCountUp } from '../../lib/useCountUp'
import { useShop } from '../../lib/progress'
import { BalanceRadarCard } from '../stats/StatCards'
import { WaterCard } from './WaterCard'
import { useSections } from '../settings/SettingsPage'
import { AiWeeklyCard } from '../ai/ai'
import { HomeGoalsStrip } from '../goals/HomeGoalsStrip'
import { HomeFoodCard } from '../nutrition/HomeFoodCard'
import { reasonLabel } from './activity'
import { HomeHeroSkeleton } from '../../components/skeletons'

const modules = [
  { key: 'finance', to: '/financeiro', icon: Wallet, color: 'var(--mod-finance)' },
  { key: 'routine', to: '/rotina', icon: ListChecks, color: 'var(--mod-routine)', iconColor: 'var(--colors-gray-12)' },
  { key: 'training', to: '/treino', icon: Barbell, color: 'var(--mod-training)', label: 'levels.gym' },
  { key: 'bjj', to: '/treino', icon: HandFist, color: 'var(--mod-bjj)', label: 'levels.bjj' },
] as const

export function HomePage() {
  const { t, i18n } = useTranslation()
  const { me, photoUrl } = useAuth()
  const s = me!.settings
  const g = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const day = useQuery({ queryKey: ['day', s.timezone, s.dayStartTime, s.closingTime], queryFn: () => api<Day>('/api/day'), refetchInterval: 60_000 })
  const closing = useQuery({ queryKey: ['closing-pending'], queryFn: () => api<DayPending[]>('/api/closing/pending'), refetchInterval: 60_000 })
  const pendingTopics = (closing.data ?? []).reduce((n, d) => n + d.topics.length, 0)
  const fx = useQuery({ queryKey: ['fx'], queryFn: () => api<Rates>('/api/fx'), staleTime: 10 * 60_000 })

  const [hidden, toggleHidden] = useHideValues()
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const sections = useSections()
  const destinations = [
    ...modules.map((m) => ({ to: m.to, label: t(`modules.${m.key}.name`), icon: m.icon })),
    { to: '/fechamento', label: t('home.closingTitle'), icon: Moon },
    { to: '/conquistas', label: t('progress.tabs.achievements'), icon: Medal },
    { to: '/conquistas?aba=loja', label: t('progress.tabs.shop'), icon: Storefront },
    { to: '/conquistas?aba=inventario', label: t('progress.tabs.inventory'), icon: Backpack },
    { to: '/conquistas?aba=recompensas', label: t('progress.tabs.rewards'), icon: Gift },
    ...sections.map((x) => ({ to: `/mais/${x.id}`, label: x.label, icon: x.icon })),
  ]
  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const results = q.trim() ? destinations.filter((d) => norm(d.label).includes(norm(q.trim()))) : []
  const lang = i18n.language
  const dateLabel = day.data
    ? new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day.data.today}T12:00:00`))
    : ''
  const lvl = g.data?.global
  const toNext = lvl ? lvl.xpForNext - lvl.xpIntoLevel : 100
  const tokens = useCountUp(g.data?.tokens ?? 0)
  const shop = useShop()
  const frame = shop.data?.frame ?? null
  const title = shop.data?.title ?? null

  return (
    // three bands with room between them (now · progress · context) and tighter spacing inside each, so the eye can rest
    <div className="home-stack">
      <div className="home-band">
      <div>
        <styled.p fontSize="13px" color="muted" mb="2">{dateLabel ? dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1) : t('home.today')}</styled.p>
        <styled.div display="flex" alignItems="center" gap={{ base: '3', md: '4' }}>
          <Link to="/mais/perfil" aria-label={t('settings.profile')} className="avatar-link">
            <styled.span display={{ base: 'inline-flex', md: 'none' }}><UserAvatar name={me!.displayName} src={photoUrl} size={48} frame={frame} /></styled.span>
            <styled.span display={{ base: 'none', md: 'inline-flex' }}><UserAvatar name={me!.displayName} src={photoUrl} size={56} frame={frame} /></styled.span>
          </Link>
          <styled.div minW="0">
            <Greeting>{t('home.greeting', { name: me!.displayName.split(' ')[0] })}</Greeting>
            {title && <styled.p fontSize="14px" mt="0.5" color="muted" truncate><Link to="/conquistas?aba=loja" style={{ color: 'inherit', textDecoration: 'none' }}>{t(`progress.items.${title}`)}</Link></styled.p>}
          </styled.div>
        </styled.div>
      </div>

      <styled.div display="flex" alignItems="center" gap="2">
        <styled.div position="relative" flex="1">
          <styled.span position="absolute" left="4" top="50%" zIndex="1" color="muted" pointerEvents="none" style={{ transform: 'translateY(-50%)' }}><MagnifyingGlass size={20} weight="light" aria-hidden /></styled.span>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.searchPlaceholder')} aria-label={t('home.searchPlaceholder')} pl="12"
            onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) navigate(results[0].to) }} />
        </styled.div>
        <styled.button type="button" onClick={toggleHidden} aria-label={hidden ? t('home.showValues') : t('home.hideValues')} aria-pressed={hidden} bg="transparent" borderWidth="0" p="0" cursor="pointer">
          <IconRing icon={hidden ? EyeSlash : Eye} size={44} framed />
        </styled.button>
        <Link to="/mais" aria-label={t('home.settingsShortcut')}><IconRing icon={GearSix} size={44} framed /></Link>
      </styled.div>
      {q.trim() && (
        <Card density="dense">
          {results.length === 0 ? <Muted p="3">{t('home.noResults')}</Muted> : results.map((d) => (
            <Link key={d.to} to={d.to} style={{ textDecoration: 'none' }}>
              <styled.span className="edge-row" display="flex" alignItems="center" gap="3" minH="48px" px="3" borderRadius="control" fontSize="sm" color="gray.12"><d.icon size={20} weight="light" aria-hidden />{d.label}</styled.span>
            </Link>
          ))}
        </Card>
      )}

      {/* The one focal card: where you stand and what to do next. */}
      {g.isPending ? <HomeHeroSkeleton /> : <Card hero className="fade-in">
        <styled.div display="flex" justifyContent="space-between" alignItems="flex-start" gap="4">
          <styled.div display="flex" alignItems="center" gap="4" minW="0">
            <RankBadge rank={g.data?.rankIndex ?? 0} size={64} />
            <styled.div minW="0">
              <styled.p fontSize="13px" color="muted">{t(`ranks.r${g.data?.rankIndex ?? 0}`)}</styled.p>
              <styled.p fontFamily="body" fontWeight="600" letterSpacing="-0.03em" fontSize={{ base: '36px', md: '44px' }} lineHeight="1" mt="1" fontVariantNumeric="tabular-nums">
                <styled.span fontFamily="body" fontSize="15px" color="muted" mr="2" verticalAlign="middle">{t('home.level')}</styled.span>{lvl?.level ?? 1}
              </styled.p>
            </styled.div>
          </styled.div>
          <Link to="/conquistas?aba=loja" aria-label={`${t('home.tokens')}: ${hidden ? '' : tokens}. ${t('progress.tabs.shop')}`} className="avatar-link" style={{ display: 'block', textAlign: 'right', flexShrink: 0, color: 'inherit', textDecoration: 'none' }}>
            <styled.p fontSize="22px" fontWeight="600" lineHeight="1" display="inline-flex" alignItems="center" gap="2" fontVariantNumeric="tabular-nums">
              <Coin size={20} weight="light" aria-hidden style={{ color: 'var(--accent)' }} />{mask(hidden, tokens)}
            </styled.p>
            <styled.p mt="1.5" fontSize="13px" color="muted" display="flex" justifyContent="flex-end" alignItems="center" gap="1">{t('home.tokens')}<CaretRight size={12} weight="light" aria-hidden /></styled.p>
          </Link>
        </styled.div>
        <styled.div mt="5" mb="2"><ProgressBar color="var(--accent)" label={t('home.level')} value={lvl ? (lvl.xpIntoLevel / lvl.xpForNext) * 100 : 0} /></styled.div>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
          <styled.p fontSize="13px" color="muted" fontVariantNumeric="tabular-nums">{t('home.toNext', { xp: toNext })}</styled.p>
          <NavHint to="/conquistas">{t('hints.achievements')}</NavHint>
        </styled.div>

        <styled.div mt="5" pt="4" borderTopWidth="1px" borderStyle="dashed" borderColor="hairlineStrong"
          display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
          <styled.div display="flex" alignItems="center" gap="3" minW="0">
            <Moon size={20} weight="light" aria-hidden />
            <div>
              <styled.p fontSize="15px" fontWeight="500">{t('home.closingTitle')}</styled.p>
              {pendingTopics > 0
                ? <styled.p fontSize="13px" color="muted">{t('closing.pending', { n: pendingTopics })}</styled.p>
                : <styled.p fontSize="13px" color="muted">{day.data?.closingDue ? t('closing.doneHelp') : t('home.closingLater', { time: (day.data?.closingTime ?? s.closingTime).slice(0, 5) })}</styled.p>}
            </div>
          </styled.div>
          {pendingTopics > 0 && (
            <styled.div w={{ base: 'full', sm: 'auto' }}>
              <Link to="/fechamento" style={{ display: 'block' }}><Button variant="solid" w="full" icon={<Moon size={20} weight="fill" aria-hidden />}>{t('home.closingStart')}</Button></Link>
            </styled.div>
          )}
        </styled.div>
      </Card>}

      {/* computers: water beside the goals (the goals take the whole row when there's no water card) */}
      <div className="home-pair">
        <WaterCard />
        <HomeGoalsStrip />
      </div>

      <HomeFoodCard />

      <AiWeeklyCard />
      </div>

      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', lg: '3fr 2fr' }} gap={{ base: '4', lg: '5' }} alignItems="stretch">
      <Card display="flex" flexDirection="column">
        <Eyebrow dash mb="4">{t('home.modules')}</Eyebrow>
        {/* rows spread over the card's height when it sits beside the radar on wide screens */}
        <styled.div display="flex" flexDirection="column" flex="1" justifyContent="space-around">
          {modules.map(({ key, to, icon, color, ...m }) => {
            const l = g.data?.[key]
            return (
              <Link key={key} to={to} data-zone={key === 'finance' ? '3' : '2'} className="list-row edge-row" style={{ textDecoration: 'none', gap: 16, minHeight: 64, paddingBlock: 12 }}>
                <styled.div display="contents">
                  <IconRing icon={icon} color={'iconColor' in m ? m.iconColor : color} />
                  <styled.div flex="1" minW="0">
                    <styled.div display="flex" justifyContent="space-between" alignItems="baseline" gap="3">
                      <styled.p fontSize="15px" fontWeight="500" truncate>{t('label' in m ? m.label : `modules.${key}.name`)}</styled.p>
                      <styled.p fontSize="13px" color="muted" flexShrink="0" fontVariantNumeric="tabular-nums">{t('home.level')} {l?.level ?? 1}</styled.p>
                    </styled.div>
                    <styled.div mt="2"><ProgressBar glow color={color} label={t('label' in m ? m.label : `modules.${key}.name`)} value={l ? (l.xpIntoLevel / l.xpForNext) * 100 : 0} /></styled.div>
                  </styled.div>
                  <CaretRight size={16} weight="light" aria-hidden style={{ color: 'var(--colors-muted)' }} />
                </styled.div>
              </Link>
            )
          })}
        </styled.div>
      </Card>
      <BalanceRadarCard />
      </styled.div>

      {/* context: quieter cards, read after the rest */}
      <styled.div display="grid" gridTemplateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={{ base: '4', lg: '5' }} alignItems="start">
        <Card className="card-quiet">
          <styled.div display="flex" justifyContent="space-between" alignItems="baseline" gap="3" mb="3">
            <Eyebrow dash>{t('home.rates')}</Eyebrow>
            <styled.p fontSize="13px" color="muted">{t('home.ratesBase', { code: s.primaryCurrency })}</styled.p>
          </styled.div>
          {fx.data && fx.data.rates.length > 0 ? (
            <styled.div display="flex" flexDirection="column">
              {s.visibleCurrencies.filter((c) => c !== s.primaryCurrency).map((code, i) => {
                const v = convert(1, s.primaryCurrency, code, fx.data.rates)
                return (
                  <styled.div key={code} display="flex" justifyContent="space-between" alignItems="center" gap="3" minH="48px" fontSize="sm"
                    style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                    <styled.span display="inline-flex" alignItems="center" gap="3" color="gray.12" fontWeight="500"><CurrencyIcon code={code} size={28} />{code}</styled.span>
                    <styled.span color="gray.12" fontVariantNumeric="tabular-nums">{v === null ? '—' : formatMoney(v, code, lang)}</styled.span>
                  </styled.div>
                )
              })}
              {fx.data.stale && <Muted fontSize="13px" mt="2">{t('home.ratesStale')}</Muted>}
            </styled.div>
          ) : <Muted>{t('home.ratesEmpty')}</Muted>}
          <styled.div mt="2" display="flex"><NavHint to="/mais/moedas">{t('hints.currencies')}</NavHint></styled.div>
        </Card>

        <Card className="card-quiet">
          <Eyebrow dash mb="3">{t('home.recent')}</Eyebrow>
          {g.data && g.data.recent.length > 0 ? (
            <styled.div display="flex" flexDirection="column">
              {g.data.recent.slice(0, 6).map((e, i) => (
                <styled.div key={i} display="flex" justifyContent="space-between" alignItems="center" gap="3" minH="44px" fontSize="sm"
                  style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                  <styled.span color="gray.12" truncate>{reasonLabel(e.reason, t)}</styled.span>
                  <styled.span color={e.tokens >= 0 ? 'positive' : 'negative'} flexShrink="0" fontVariantNumeric="tabular-nums">{e.tokens >= 0 ? '+' : ''}{e.tokens}</styled.span>
                </styled.div>
              ))}
            </styled.div>
          ) : (
            <styled.div className="edge-dashed" borderRadius="control" p="4" display="flex" alignItems="center" gap="3">
              <Sparkle size={20} weight="light" aria-hidden style={{ color: 'var(--colors-muted)' }} />
              <Muted fontSize="13px">{t('home.recentEmpty')}</Muted>
            </styled.div>
          )}
        </Card>
      </styled.div>
    </div>
  )
}
