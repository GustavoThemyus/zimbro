import { Barbell, GearSix, House, ListChecks, Wallet } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Wordmark } from '../Monogram'
import { UserAvatar } from '../UserAvatar'
import { useAuth } from '../../app/AuthContext'

const items = [
  { to: '/', key: 'home', icon: House },
  { to: '/financeiro', key: 'finance', icon: Wallet },
  { to: '/rotina', key: 'routine', icon: ListChecks },
  { to: '/treino', key: 'training', icon: Barbell },
  { to: '/mais', key: 'more', icon: GearSix },
] as const

function activeIndex(pathname: string) {
  const i = items.findIndex((it) => (it.to === '/' ? pathname === '/' : pathname.startsWith(it.to)))
  return i < 0 ? 0 : i
}

/** One pill that slides under the active tab. It is measured, so it works for both the bottom bar and the sidebar. */
function NavTabs({ side }: { side?: boolean }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const active = activeIndex(pathname)
  const box = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLAnchorElement | null)[]>([])
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const [ready, setReady] = useState(false)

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
  }, [active])

  return (
    <styled.div ref={box} position="relative" display="flex" flexDirection={side ? 'column' : 'row'} gap={side ? '1' : '0.5'} w={side ? 'auto' : 'full'} role="presentation">
      {rect && (
        <styled.span className="glass glass-tab" aria-hidden position="absolute" top="0" left="0" borderRadius="pill" pointerEvents="none"
          style={{ width: rect.w, height: rect.h, transform: `translate(${rect.x}px, ${rect.y}px)`, transition: ready ? 'transform .2s cubic-bezier(0.4,0,0.2,1), width .2s cubic-bezier(0.4,0,0.2,1), height .2s cubic-bezier(0.4,0,0.2,1)' : 'none' }} />
      )}
      {items.map(({ to, key, icon: Icon }, i) => (
        <Link key={to} to={to} ref={(el) => { refs.current[i] = el }} aria-current={i === active ? 'page' : undefined} style={{ textDecoration: 'none', position: 'relative', flex: side ? undefined : 1, minWidth: 0 }}>
          <styled.span display="flex" flexDirection={side ? 'row' : 'column'} alignItems="center" justifyContent={side ? 'flex-start' : 'center'}
            gap={side ? '3' : '4px'} minH={side ? '44px' : '56px'} w="full" px={side ? '4' : '2'} borderRadius="pill"
            fontSize={side ? 'sm' : '11px'} color={i === active ? 'gray.default' : 'muted'} transition="color .15s" _hover={{ color: 'gray.default' }}>
            <Icon size={22} weight={i === active ? 'regular' : 'light'} aria-hidden />{t(`nav.${key}`)}
          </styled.span>
        </Link>
      ))}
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
  return <div ref={el} className="top-scrim" aria-hidden />
}

export function Shell() {
  const { me, photoUrl } = useAuth()
  return (
    <styled.div minH="100dvh" color="gray.12">
      <TopScrim />
      <styled.aside display={{ base: 'none', md: 'flex' }} position="fixed" top="0" left="0" bottom="0" w="240px" flexDirection="column"
        gap="6" p="5" borderRightWidth="1px" borderColor="hairline">
        <styled.div px="3" py="1" color="gray.default"><Wordmark size={30} /></styled.div>
        <styled.nav aria-label="Principal"><NavTabs side /></styled.nav>
        <styled.div mt="auto" display="flex" alignItems="center" gap="3" px="2">
          <UserAvatar name={me?.displayName ?? ''} src={photoUrl} size={36} />
          <styled.span fontSize="sm" color="muted" truncate>{me?.displayName}</styled.span>
        </styled.div>
      </styled.aside>

      <styled.main className="app-main" ml={{ base: '0', md: '240px' }} px={{ base: '4', md: '8' }} pt={{ base: 'calc(16px + env(safe-area-inset-top))', md: '8' }}
        pb={{ base: 'calc(120px + env(safe-area-inset-bottom))', md: '10' }} maxW="1200px">
        <Outlet />
      </styled.main>

      <styled.nav aria-label="Principal" className="glass glass-bar" display={{ base: 'flex', md: 'none' }} position="fixed" p="1.5"
        borderRadius="pill" zIndex="10" style={{ left: 16, right: 16, bottom: 'max(16px, calc(env(safe-area-inset-bottom) - 12px))' }}>
        <NavTabs />
      </styled.nav>
    </styled.div>
  )
}
