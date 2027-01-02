import { ProgressionHost } from '../../features/progression/ProgressionHost'
import { SyncErrorHost } from '../SyncErrorHost'
import { TooltipHost } from '../TooltipHost'
import { PageErrorBoundary } from './PageErrorBoundary'
import { ForkKnife, Barbell, Flag, GearSix, House, ListChecks, Medal, Moon, SidebarSimple, Storefront, Wallet, type Icon } from '@phosphor-icons/react'
import { Fragment, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { MODULES } from '../../lib/modules'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Monogram, Wordmark } from '../Monogram'
import { UserAvatar } from '../UserAvatar'
import { RankIcon } from '../../features/progression/RankIcon'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { DayPending, Gamification } from '../../lib/types'
import { useMedia } from '../../lib/useMedia'
import { useAuth } from '../../app/AuthContext'
import { AppBackground } from '../../features/look/AppBackground'
import { ListSkeleton } from '../skeletons'
import { useShop } from '../../lib/progress'

type NavItem = { to: string; key: string; icon: Icon; group?: number }

/** Mobile bottom bar: always these five. */
const items: NavItem[] = [
  { to: '/', key: 'home', icon: House },
  { to: '/financeiro', key: 'finance', icon: Wallet },
  { to: '/rotina', key: 'routine', icon: ListChecks },
  { to: '/treino', key: 'training', icon: Barbell },
  { to: '/mais', key: 'more', icon: GearSix },
]

/** Sidebar (tablet and up): the modules, then progress and the daily close, then settings. A hairline separates the groups. */
const sideItems: NavItem[] = [
  { to: '/', key: 'home', icon: House, group: 0 },
  { to: '/financeiro', key: 'finance', icon: Wallet, group: 0 },
  { to: '/rotina', key: 'routine', icon: ListChecks, group: 0 },
  { to: '/treino', key: 'training', icon: Barbell, group: 0 },
  { to: '/alimentacao', key: 'food', icon: ForkKnife, group: 0 },
  { to: '/metas', key: 'goals', icon: Flag, group: 1 },
  { to: '/conquistas', key: 'achievements', icon: Medal, group: 1 },
  { to: '/conquistas?aba=loja', key: 'shop', icon: Storefront, group: 1 },
  { to: '/fechamento', key: 'closing', icon: Moon, group: 1 },
  { to: '/mais', key: 'more', icon: GearSix, group: 2 },
]

const SIDE_BRAND: Partial<Record<string, string>> = {
  finance: MODULES.finance.brand, routine: MODULES.central.brand, training: MODULES.forge.brand, food: MODULES.fuel.brand,
  goals: MODULES.quest.brand, achievements: MODULES.vault.brand, closing: MODULES.close.brand,
}

function activeIndex(pathname: string) {
  // achievements, shop and rewards are reached from "Mais"
  if (pathname.startsWith('/conquistas')) pathname = '/mais'
  // the daily close has its own header (CLOSE): no tab lights, so it never reads as Home
  if (pathname.startsWith('/fechamento')) return -1
  // the Goals page is opened from Home, so Home stays lit
  if (pathname.startsWith('/metas')) pathname = '/'
  const i = items.findIndex((it) => (it.to === '/' ? pathname === '/' : pathname.startsWith(it.to)))
  return i < 0 ? 0 : i
}

/** Sidebar: each destination lights itself; the shop tab lights "Loja" and the other progress tabs light "Conquistas". */
function sideActiveIndex(pathname: string, search: string) {
  const key = pathname === '/' ? 'home'
    : pathname.startsWith('/cartoes') ? 'finance'
    : pathname.startsWith('/conquistas') ? (new URLSearchParams(search).get('aba') === 'loja' ? 'shop' : 'achievements')
    : sideItems.find((it) => it.to !== '/' && !it.to.includes('?') && pathname.startsWith(it.to))?.key
  const i = sideItems.findIndex((it) => it.key === key)
  return i < 0 ? 0 : i
}

/** One pill that slides under the active tab. It is measured, so it works for both the bottom bar and the sidebar. */
function NavTabs({ side, collapsed }: { side?: boolean; collapsed?: boolean }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const list = side ? sideItems : items
  const active = side ? sideActiveIndex(pathname, search) : activeIndex(pathname)
  const box = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLAnchorElement | null)[]>([])
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [ready, setReady] = useState(false)
  // same query and cache as Home's closing card; only fetched while the sidebar is on screen
  const wide = useMedia('(min-width: 768px)')
  const closing = useQuery({ queryKey: ['closing-pending'], queryFn: () => api<DayPending[]>('/api/closing/pending'), refetchInterval: 60_000, enabled: !!side && wide })
  const pending = (closing.data ?? []).reduce((n, d) => n + d.topics.length, 0)

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[active]
      if (!el || el.offsetWidth === 0) return setRect(null)
      setRect({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })
    }
    measure()
    const raf = requestAnimationFrame(() => setReady(true)) // no slide on first paint
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => { ro.disconnect(); cancelAnimationFrame(raf) }
  }, [active, collapsed])

  return (
    <styled.div ref={box} position="relative" display="flex" flexDirection={side ? 'column' : 'row'} gap={side ? '1' : '0.5'} w={side ? 'auto' : 'full'} role="presentation">
      {rect && (
        <styled.span className="glass glass-tab" aria-hidden position="absolute" top="0" left="0" borderRadius="pill" pointerEvents="none"
          style={{ width: rect.w, height: rect.h, transform: `translate(${rect.x}px, ${rect.y}px)`, transition: ready ? 'transform .2s cubic-bezier(0.4,0,0.2,1), width .2s cubic-bezier(0.4,0,0.2,1), height .2s cubic-bezier(0.4,0,0.2,1)' : 'none' }} />
      )}
      {list.map(({ to, key, icon: Icon, group }, i) => {
        const plain = t(`nav.${key}`)
        // the sidebar names the parts by their own names (Finance, Central...); the plain name stays in the tooltip and for screen readers
        const brand = side ? SIDE_BRAND[key] : undefined
        const label = brand ?? plain
        const count = key === 'closing' && pending > 0 ? pending : 0
        const spoken = brand ? `${brand}, ${plain}` : plain
        const name = count ? `${spoken}, ${t('closing.pending', { count })}` : spoken
        return (
          <Fragment key={to}>
            {side && i > 0 && group !== list[i - 1].group && <styled.span aria-hidden display="block" h="1px" bg="hairline" my="2" mx={collapsed ? '2' : '4'} />}
            <Link to={to} ref={(el) => { refs.current[i] = el }} title={collapsed || brand ? name : undefined} aria-label={collapsed || count || brand ? name : undefined} aria-current={i === active ? 'page' : undefined} style={{ textDecoration: 'none', position: 'relative', flex: side ? undefined : 1, minWidth: 0 }}>
              <styled.span display="flex" flexDirection={side ? 'row' : 'column'} alignItems="center" justifyContent={side && !collapsed ? 'flex-start' : 'center'}
                gap={side ? '3' : '4px'} minH={side ? '44px' : '56px'} w="full" px={side && !collapsed ? '4' : '2'} borderRadius="pill"
                fontSize={side ? 'sm' : '11px'} color={i === active ? 'gray.default' : 'muted'} transition="color .15s" _hover={{ color: 'gray.default' }}>
                <Icon size={24} weight={i === active ? 'regular' : 'light'} aria-hidden />{!collapsed && label}
                {count > 0 && !collapsed && <styled.span ml="auto" fontSize="12px" color="muted" fontVariantNumeric="tabular-nums" aria-hidden>{count}</styled.span>}
              </styled.span>
            </Link>
          </Fragment>
        )
      })}
    </styled.div>
  )
}

/** Soft fade at the top of the screen, visible only after the user has scrolled a bit. */
function TopScrim() {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const y = window.scrollY
      if (el.current) el.current.style.opacity = String(Math.min(1, Math.max(0, (y - 24) / 80)))
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf) }
  }, [])
  return <><div className="status-vignette" aria-hidden /><div ref={el} className="top-scrim" aria-hidden /></>
}

const COLLAPSE_KEY = 'zimbro.sidebarCollapsed'

export function Shell() {
  const { me, photoUrl } = useAuth()
  const { pathname, search } = useLocation()
  const shop = useShop()
  const lvl = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') }).data?.global.level ?? 1
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const toggle = () => setCollapsed((v) => { localStorage.setItem(COLLAPSE_KEY, v ? '0' : '1'); return !v })
  return (
    <styled.div minH="100dvh" color="gray.12">
      <AppBackground />
      <TopScrim />
      <styled.aside display={{ base: 'none', md: 'flex' }} position="fixed" top="0" left="0" bottom="0" flexDirection="column"
        gap="6" p="5" borderRightWidth="1px" borderColor="hairline" overflow="hidden"
        style={{ width: collapsed ? 84 : 240, transition: 'width .2s cubic-bezier(0.4,0,0.2,1)' }}>
        <styled.div display="flex" alignItems="center" justifyContent={collapsed ? 'center' : 'space-between'} px={collapsed ? '0' : '3'} py="1" color="gray.default" minH="44px">
          {collapsed ? <Monogram size={30} title="Zimbro" /> : <Wordmark size={30} />}
        </styled.div>
        <styled.nav aria-label="Principal" flex="1" minH="0" overflowY="auto" overflowX="hidden"><NavTabs side collapsed={collapsed} /></styled.nav>
        <styled.div mt="auto" display="flex" flexDirection="column" gap="3" alignItems={collapsed ? 'center' : 'stretch'}>
          <styled.button type="button" onClick={toggle} aria-label={collapsed ? t('nav.expand') : t('nav.collapse')} title={collapsed ? t('nav.expand') : t('nav.collapse')} aria-expanded={!collapsed}
            display="flex" alignItems="center" justifyContent={collapsed ? 'center' : 'flex-start'} gap="3" minH="44px" px={collapsed ? '0' : '4'} w={collapsed ? '44px' : 'full'}
            borderRadius="pill" bg="transparent" borderWidth="0" cursor="pointer" color="muted" fontSize="sm" _hover={{ color: 'gray.default' }}
            style={{ transform: collapsed ? 'scaleX(-1)' : undefined }}>
            <SidebarSimple size={24} weight="light" aria-hidden />
            {!collapsed && <span style={{ transform: 'none' }}>{t('nav.collapse')}</span>}
          </styled.button>
          <styled.div display="flex" alignItems="center" gap="3" px={collapsed ? '0' : '2'} justifyContent={collapsed ? 'center' : 'flex-start'}>
            <styled.span position="relative" display="inline-flex">
              <UserAvatar name={me?.displayName ?? ''} src={photoUrl} size={36} frame={shop.data?.frame} />
              <styled.span position="absolute" right="-4px" bottom="-4px" display="grid" placeItems="center" w="20px" h="20px" borderRadius="pill" aria-hidden style={{ background: "var(--canvas)", color: "var(--accent)" }}>
                <RankIcon level={lvl} size={16} strokeWidth={1.8} />
              </styled.span>
            </styled.span>
            {!collapsed && (
              <styled.span display="flex" flexDirection="column" minW="0">
                <styled.span fontSize="sm" color="muted" truncate>{me?.displayName}</styled.span>
                {shop.data?.title && <styled.span fontSize="12px" truncate style={{ color: 'var(--accent)' }}>{t(`progress.items.${shop.data.title}`)}</styled.span>}
              </styled.span>
            )}
          </styled.div>
        </styled.div>
      </styled.aside>

      <styled.main className="app-main" transition="margin-left .2s cubic-bezier(0.4,0,0.2,1)" ml={{ base: '0', md: collapsed ? '84px' : '240px' }} px={{ base: '4', md: '8' }} pt={{ base: 'calc(16px + env(safe-area-inset-top))', md: '8' }}
        pb={{ base: 'calc(120px + env(safe-area-inset-bottom))', md: '10' }}>
        {/* content is centred in the space right of the sidebar, so wide screens get even margins, not one empty strip */}
        <styled.div maxW="1200px" mx="auto" w="full"><PageErrorBoundary resetKey={pathname + search}><Suspense fallback={<ListSkeleton />}><Outlet /></Suspense></PageErrorBoundary></styled.div>
      </styled.main>
      <ProgressionHost />
      <SyncErrorHost />
      <TooltipHost />

      <styled.nav aria-label="Principal" className="glass glass-bar" display={{ base: 'flex', md: 'none' }} position="fixed" p="1.5"
        borderRadius="pill" zIndex="10" style={{ left: 16, right: 16, bottom: 'max(16px, calc(env(safe-area-inset-bottom) - 12px))' }}>
        <NavTabs />
      </styled.nav>
    </styled.div>
  )
}
