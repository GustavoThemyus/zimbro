import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Card, Loading, Skeleton, SkeletonRows } from './ui'

/** Skeletons shaped like each screen, so nothing jumps when the data arrives. */
/** `aside`: the screen is two columns on computers (3:2, like TwoCol), so a second, shorter card holds that place. */
export function ListSkeleton({ rows = 4, end = 'ball' as 'ball' | 'value' | 'none', title = true, aside = false }) {
  const { t } = useTranslation()
  const list = (
    <Card>
      {title && <styled.div display="flex" justifyContent="space-between" alignItems="center" mb="3"><Skeleton w="140px" h="15px" /><Skeleton w="36px" h="22px" /></styled.div>}
      <SkeletonRows n={rows} end={end} />
    </Card>
  )
  if (!aside) return <Loading label={t('common.loading')}>{list}</Loading>
  return (
    <Loading label={t('common.loading')} display="grid" gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }} gap={{ base: '3', lg: '4' }} alignItems="start">
      {list}
      <Card><Skeleton w="120px" h="15px" /><Skeleton h="96px" radius="10px" mt="4" /></Card>
    </Loading>
  )
}

/** Screens made of cards side by side (prayers, books, goals, shop): two columns of card shapes on computers. */
export function GridSkeleton({ cards = 4, h = '132px' }: { cards?: number; h?: string }) {
  const { t } = useTranslation()
  return (
    <Loading label={t('common.loading')} display="grid" gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }} gap={{ base: '3', lg: '4' }}>
      {Array.from({ length: cards }, (_, i) => (
        <Card key={i} minH={h} display="flex" flexDirection="column" gap="3">
          <Skeleton w="55%" h="16px" /><Skeleton w="35%" h="12px" /><Skeleton h="8px" radius="999px" mt="auto" />
        </Card>
      ))}
    </Loading>
  )
}

export function BalanceSkeleton() {
  const { t } = useTranslation()
  return (
    <Loading label={t('common.loading')} display="grid" gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }} gap="4" alignItems="start">
      <Card>
        <Skeleton w="90px" h="13px" />
        <Skeleton w="58%" h="40px" radius="8px" mt="3" />
        <styled.div mt="5" pt="4" display="grid" gridTemplateColumns="1fr 1fr" gap="4" style={{ borderTop: '1px dashed var(--colors-hairline-strong)' }}>
          <styled.div display="flex" flexDirection="column" gap="2"><Skeleton w="70px" h="12px" /><Skeleton w="110px" h="18px" /></styled.div>
          <styled.div display="flex" flexDirection="column" gap="2"><Skeleton w="70px" h="12px" /><Skeleton w="110px" h="18px" /></styled.div>
        </styled.div>
      </Card>
      <Card><Skeleton w="160px" h="15px" /><Skeleton h="120px" radius="10px" mt="4" /></Card>
    </Loading>
  )
}

export function WeekSkeleton() {
  const { t } = useTranslation()
  return (
    <Loading label={t('common.loading')}>
      <Card>
        <Skeleton w="140px" h="15px" />
        <styled.div mt="4" display="grid" gridTemplateColumns="repeat(7, 1fr)" gap="2">
          {Array.from({ length: 7 }, (_, i) => <styled.div key={i} display="flex" flexDirection="column" alignItems="center" gap="2"><Skeleton w="24px" h="10px" /><Skeleton w="36px" h="36px" radius="10px" /></styled.div>)}
        </styled.div>
      </Card>
    </Loading>
  )
}

export function ClosingSkeleton() {
  const { t } = useTranslation()
  return (
    <Loading label={t('common.loading')} display="flex" flexDirection="column" gap="5" maxW="560px" mx="auto" w="full">
      <Skeleton w="60%" h="32px" radius="8px" />
      <Skeleton h="6px" radius="999px" />
      <Card display="flex" flexDirection="column" gap="5">
        <Skeleton w="40%" h="22px" />
        {[0, 1, 2].map((i) => (
          <styled.div key={i} display="flex" flexDirection="column" gap="3">
            <Skeleton w={['70%', '58%', '64%'][i]} h="14px" />
            <styled.div display="flex" gap="2"><Skeleton w="72px" h="44px" /><Skeleton w="72px" h="44px" /></styled.div>
          </styled.div>
        ))}
      </Card>
    </Loading>
  )
}

/** Home: focal card (round emblem, two lines, bar), then module rows. */
export function HomeHeroSkeleton() {
  return (
    <Card aria-hidden>
      <styled.div display="flex" alignItems="center" gap="4">
        <Skeleton w="64px" h="64px" radius="999px" />
        <styled.div flex="1" display="flex" flexDirection="column" gap="2"><Skeleton w="80px" h="12px" /><Skeleton w="120px" h="36px" radius="8px" /></styled.div>
        <styled.div display="flex" flexDirection="column" alignItems="flex-end" gap="2"><Skeleton w="48px" h="22px" /><Skeleton w="44px" h="12px" /></styled.div>
      </styled.div>
      <Skeleton h="6px" radius="999px" mt="5" />
      <Skeleton w="150px" h="12px" mt="3" />
      <styled.div mt="5" pt="4" display="flex" alignItems="center" gap="3" style={{ borderTop: '1px dashed var(--colors-hairline-strong)' }}>
        <Skeleton w="20px" h="20px" radius="999px" />
        <styled.div flex="1" display="flex" flexDirection="column" gap="2"><Skeleton w="130px" h="14px" /><Skeleton w="100px" h="12px" /></styled.div>
      </styled.div>
    </Card>
  )
}

/** Whole app while the session is being restored (we do not yet know if the user is signed in). */
export function AppSkeleton() {
  const { t } = useTranslation()
  return (
    <Loading label={t('common.loading')} minH="100dvh" bg="surface.void" px={{ base: '4', md: '8' }} pt={{ base: '12', md: '10' }}>
      <styled.div maxW="720px" mx="auto" display="flex" flexDirection="column" gap="4">
        <Skeleton w="120px" h="12px" />
        <styled.div display="flex" alignItems="center" gap="3"><Skeleton w="48px" h="48px" radius="999px" /><Skeleton w="50%" h="40px" radius="8px" /></styled.div>
        <Skeleton h="44px" radius="10px" />
        <HomeHeroSkeleton />
        <Card><SkeletonRows n={3} end="none" /></Card>
      </styled.div>
    </Loading>
  )
}
