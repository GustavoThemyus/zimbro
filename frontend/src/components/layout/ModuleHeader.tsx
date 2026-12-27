import type { ElementType } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import type { Level } from '../../lib/types'
import { IconRing, ProgressBar } from '../ui'

/**
 * Module header: tinted icon, title and tagline, and a compact level readout on the right.
 * The module's level is context, not the focus: the tab content below is what the screen is for.
 */
export function ModuleHeader({ icon, name, tagline, color, iconColor, level }: { icon: ElementType; name: string; tagline: string; color: string; iconColor?: string; level?: Level }) {
  const { t } = useTranslation()
  const pct = level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0
  return (
    <styled.header display="flex" alignItems={{ base: 'flex-start', md: 'center' }} justifyContent="space-between" gap="4" flexWrap="wrap">
      <styled.div display="flex" alignItems="center" gap="4" minW="0">
        <span className="icon-glow" style={{ '--glow': color } as React.CSSProperties}><IconRing icon={icon} size={48} color={iconColor ?? color} /></span>
        <styled.div minW="0">
          <styled.h1 fontSize={{ base: '28px', md: '36px' }} fontWeight="600" lineHeight="1.1" letterSpacing="-0.025em">{name}</styled.h1>
          <styled.p mt="1" fontSize="13px" color="muted">{tagline}</styled.p>
        </styled.div>
      </styled.div>
      <styled.div w={{ base: 'full', md: '220px' }} flexShrink="0">
        <styled.div display="flex" justifyContent="space-between" alignItems="baseline" mb="2" fontVariantNumeric="tabular-nums">
          <styled.span fontSize="13px" color="gray.12" fontWeight="600">{t('home.level')} {level?.level ?? 1}</styled.span>
          <styled.span fontSize="12px" color="muted">{t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })}</styled.span>
        </styled.div>
        <ProgressBar glow color={color} label={`${name}: ${t('home.level')}`} value={pct} />
      </styled.div>
    </styled.header>
  )
}
