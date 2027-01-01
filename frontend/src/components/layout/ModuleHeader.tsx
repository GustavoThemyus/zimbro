import type { ElementType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import type { Level } from '../../lib/types'
import { IconRing, ProgressBar } from '../ui'
import { MODULES, type ModuleId } from '../../lib/modules'

/**
 * Module header: tinted icon, title and tagline, and a compact level readout on the right.
 * The module's level is context, not the focus: the tab content below is what the screen is for.
 */
interface HeaderLevel { label: string; color: string; level?: Level }

/** `plain`: a page without a level of its own (no XP bar on the right). */
/** `module`: the part's own name becomes the title, and the plain name (`name`) leads the line under it. */
/** `aside`: the page's own readout on the right (the Vault's token balance) in place of the level bar. */
export function ModuleHeader({ icon, name, tagline, color, iconColor, level, levels, plain, module, aside }: { icon: ElementType; name: string; tagline?: string; color: string; iconColor?: string; level?: Level; levels?: HeaderLevel[]; plain?: boolean; module?: ModuleId; aside?: ReactNode }) {
  const { t } = useTranslation()
  const pct = level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0
  return (
    <styled.header display="flex" alignItems={{ base: 'flex-start', md: 'center' }} justifyContent="space-between" gap="4" flexWrap="wrap">
      <styled.div display="flex" alignItems="center" gap="4" minW="0">
        <span className="icon-glow" style={{ '--glow': color } as React.CSSProperties}><IconRing icon={icon} size={48} color={iconColor ?? color} /></span>
        <styled.div minW="0">
          <styled.h1 fontSize={{ base: '22px', md: '28px' }} fontWeight="600" lineHeight="1.1" fontFamily="caps" letterSpacing="0.04em" textTransform="uppercase">{module ? MODULES[module].brand : name}</styled.h1>
          <styled.p mt="1" fontSize="13px" color="muted">{module ? <><styled.span color="gray.12">{name}</styled.span>{tagline && <> · {tagline}</>}</> : tagline}</styled.p>
        </styled.div>
      </styled.div>
      {aside ?? (plain ? null : levels ? (
        // two sides with their own level (gym and jiu-jitsu): side by side on the phone, stacked on wide screens
        <styled.div w={{ base: 'full', md: '240px' }} flexShrink="0" display="grid" gridTemplateColumns={{ base: '1fr 1fr', md: '1fr' }} gap={{ base: '4', md: '3' }}>
          {levels.map((l) => (
            <div key={l.label}>
              <styled.div display="flex" justifyContent="space-between" alignItems="baseline" gap="2" mb="1.5" fontVariantNumeric="tabular-nums">
                <styled.span fontSize="13px" color="gray.12" fontWeight="600" truncate>{l.label}</styled.span>
                <styled.span fontSize="12px" color="muted" flexShrink="0">{t('home.level')} {l.level?.level ?? 1}</styled.span>
              </styled.div>
              <ProgressBar glow color={l.color} label={`${l.label}: ${t('home.level')}`} value={l.level ? (l.level.xpIntoLevel / l.level.xpForNext) * 100 : 0} />
            </div>
          ))}
        </styled.div>
      ) : (
      <styled.div w={{ base: 'full', md: '220px' }} flexShrink="0">
        <styled.div display="flex" justifyContent="space-between" alignItems="baseline" mb="2" fontVariantNumeric="tabular-nums">
          <styled.span fontSize="13px" color="gray.12" fontWeight="600">{t('home.level')} {level?.level ?? 1}</styled.span>
          <styled.span fontSize="12px" color="muted">{t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })}</styled.span>
        </styled.div>
        <ProgressBar glow color={color} label={`${name}: ${t('home.level')}`} value={pct} />
      </styled.div>
      ))}
    </styled.header>
  )
}
