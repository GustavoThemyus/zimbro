import { CaretRight, Gift, Medal, SignOut, Storefront } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useAuth } from '../../app/AuthContext'
import { Card, Display, Eyebrow, IconRing } from '../../components/ui'
import { useSections } from './SettingsPage'

const GROUPS = [
  { key: 'account', ids: ['perfil', 'aparencia', 'moedas', 'horarios'] },
  { key: 'closing', ids: ['perguntas', 'notificacoes'] },
  { key: 'system', ids: ['ia', 'regras'] },
] as const

const PROGRESS = [
  { key: 'achievements', to: '/conquistas', icon: Medal },
  { key: 'shop', to: '/conquistas?aba=loja', icon: Storefront },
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
      <Card py="3">
        <Eyebrow dash mt="1" mb="2">{t('more.groups.progress')}</Eyebrow>
        {PROGRESS.map((x, i) => (
          <Link key={x.key} to={x.to} style={{ textDecoration: 'none', display: 'block' }}>
            <styled.span className="edge-row" display="flex" alignItems="center" gap="3" minH="60px" px="3" mx="-3" borderRadius="control" color="gray.12"
              style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
              <IconRing icon={x.icon} size={40} framed />
              <styled.span flex="1" minW="0" display="flex" flexDirection="column">
                <styled.span fontSize="15px" fontWeight="500" truncate>{t(`progress.tabs.${x.key}`)}</styled.span>
                <styled.span fontSize="13px" color="muted" truncate>{t(`more.desc.${x.key}`)}</styled.span>
              </styled.span>
              <CaretRight size={16} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />
            </styled.span>
          </Link>
        ))}
      </Card>
      {GROUPS.map((g) => (
        <Card key={g.key} py="3">
          <Eyebrow dash mt="1" mb="2">{t(`more.groups.${g.key}`)}</Eyebrow>
          {g.ids.map((id, i) => {
            const x = sections.find((s) => s.id === id)
            if (!x) return null
            return (
              <Link key={id} to={`/mais/${id}`} style={{ textDecoration: 'none', display: 'block' }}>
                <styled.span className="edge-row" display="flex" alignItems="center" gap="3" minH="60px" px="3" mx="-3" borderRadius="control" color="gray.12"
                  style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                  <IconRing icon={x.icon} size={40} framed />
                  <styled.span flex="1" minW="0" display="flex" flexDirection="column">
                    <styled.span fontSize="15px" fontWeight="500" truncate>{x.label}</styled.span>
                    <styled.span fontSize="13px" color="muted" truncate>{t(`more.desc.${id}`)}</styled.span>
                  </styled.span>
                  <CaretRight size={16} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />
                </styled.span>
              </Link>
            )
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
