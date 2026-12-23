import { Backpack, Flag, Gift, Medal, SignOut, Storefront } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useAuth } from '../../app/AuthContext'
import { Card, Display, Eyebrow, IconRing, RowLink } from '../../components/ui'
import { useSections } from './SettingsPage'

const GROUPS = [
  { key: 'account', ids: ['perfil', 'aparencia', 'moedas', 'horarios'] },
  { key: 'closing', ids: ['perguntas', 'notificacoes'] },
  { key: 'system', ids: ['ia', 'regras'] },
] as const

const PROGRESS = [
  { key: 'achievements', to: '/conquistas', icon: Medal },
  { key: 'shop', to: '/conquistas?aba=loja', icon: Storefront },
  { key: 'inventory', to: '/conquistas?aba=inventario', icon: Backpack },
  { key: 'rewards', to: '/conquistas?aba=recompensas', icon: Gift },
] as const

/** "Mais": settings grouped by what they are about, one row per area (icon, name, what is inside). */
export function MorePage() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const sections = useSections()
  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <Display>{t('nav.more')}</Display>
      <CardGrid>
      <Card>
        <Eyebrow dash mb="2">{t('more.groups.progress')}</Eyebrow>
        <RowLink to="/metas" icon={<IconRing icon={Flag} size={40} framed />} title={t('goals.title')} desc={t('more.desc.goals')} />
        {PROGRESS.map((x) => (
          <RowLink key={x.key} to={x.to} icon={<IconRing icon={x.icon} size={40} framed />} title={t(`progress.tabs.${x.key}`)} desc={t(`more.desc.${x.key}`)} />
        ))}
      </Card>
      {GROUPS.map((g) => (
        <Card key={g.key}>
          <Eyebrow dash mb="2">{t(`more.groups.${g.key}`)}</Eyebrow>
          {g.ids.map((id) => {
            const x = sections.find((s) => s.id === id)
            return x ? <RowLink key={id} to={`/mais/${id}`} icon={<IconRing icon={x.icon} size={40} framed />} title={x.label} desc={t(`more.desc.${id}`)} /> : null
          })}
        </Card>
      ))}
      </CardGrid>
      <styled.button type="button" onClick={() => void logout()} className="edge edge-hot" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '280px' }} display="flex" alignItems="center" gap="3" minH="60px" px="4"
        borderRadius="card" bg="surface.card" borderWidth="0" cursor="pointer" color="negative" fontSize="15px" textAlign="left">
        <SignOut size={20} weight="light" aria-hidden />{t('settings.logout')}
      </styled.button>
    </styled.div>
  )
}
