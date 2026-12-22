import { Barbell, ListChecks, Wallet } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { Gamification } from '../../lib/types'
import { Card, Display, Eyebrow, ProgressBar, IconRing, Muted, Stat } from '../../components/ui'

const meta = {
  finance: { icon: Wallet },
  routine: { icon: ListChecks },
  training: { icon: Barbell },
} as const

export type ModuleKey = keyof typeof meta

export function ModulePage({ module }: { module: ModuleKey }) {
  const { t } = useTranslation()
  const { data } = useQuery({ queryKey: ['gamification'], queryFn: () => api<Gamification>('/api/gamification') })
  const level = data?.[module]
  return (
    <styled.div display="flex" flexDirection="column" gap="4" maxW="720px">
      <styled.div display="flex" alignItems="center" gap="4">
        <IconRing icon={meta[module].icon} size={48} />
        <div>
          <Display>{t(`modules.${module}.name`)}</Display>
          <Muted>{t(`modules.${module}.tagline`)}</Muted>
        </div>
      </styled.div>
      <Card tone="light">
        <Eyebrow mb="4" color="fg.highlightMuted">{t('home.level')}</Eyebrow>
        <Stat tone="light" value={level?.level ?? 1} label={t('home.toNext', { xp: level ? level.xpForNext - level.xpIntoLevel : 100 })} />
        <styled.div mt="4"><ProgressBar onLight label={t('home.level')} value={level ? (level.xpIntoLevel / level.xpForNext) * 100 : 0} /></styled.div>
      </Card>
      <Muted>{t('modules.placeholder')}</Muted>
    </styled.div>
  )
}
