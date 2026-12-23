import type { ReactNode } from 'react'
import { styled } from 'styled-system/jsx'

/**
 * Mobile: one column, main then aside (reading order unchanged).
 * From lg: main ~3/5 on the left, aside ~2/5 on the right, both top-aligned, so wide screens have no empty strip.
 */
/** `asideFirst`: on phones the aside (actions) comes before the main list; from lg it sits on the right as usual. */
export function TwoCol({ main, aside, asideFirst }: { main: ReactNode; aside: ReactNode; asideFirst?: boolean }) {
  return (
    <styled.div display="grid" gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }} gap={{ base: '3', lg: '4' }} alignItems="start">
      <styled.div display="flex" flexDirection="column" gap={{ base: '3', lg: '4' }} minW="0">{main}</styled.div>
      <styled.div display="flex" flexDirection="column" gap={{ base: '3', lg: '4' }} minW="0" order={asideFirst ? { base: '-1', lg: '0' } : undefined}>{aside}</styled.div>
    </styled.div>
  )
}

/** Cards of equal weight (accounts, goals, routines): one column on phones, two from lg. */
/** Two columns on wide screens; cards side by side share the same height so the grid reads as one surface. */
export function CardGrid({ children }: { children: ReactNode }) {
  return <styled.div display="grid" gridTemplateColumns={{ base: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }} gap={{ base: '3', lg: '4' }} alignItems="stretch">{children}</styled.div>
}
