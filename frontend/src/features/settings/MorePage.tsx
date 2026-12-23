import { SignOut } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { Display, IconRing } from '../../components/ui'
import { useSections } from './SettingsPage'

/** "Mais": a grid of tiles (icon on top, label below), one per settings area. */
export function MorePage() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const sections = useSections()
  const tile = { className: 'edge edge-hot', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '5', minH: '116px', p: '4', borderRadius: 'card',
    bg: 'surface.card', textAlign: 'left', cursor: 'pointer', color: 'gray.12', fontSize: 'sm', lineHeight: '1.3', borderWidth: '0' } as const
  return (
    <styled.div display="flex" flexDirection="column" gap="5" maxW="720px">
      <Display>{t('nav.more')}</Display>
      <styled.div display="grid" gridTemplateColumns={{ base: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' }} gap="3">
        {sections.map((x) => (
          <Link key={x.id} to={`/mais/${x.id}`} style={{ textDecoration: 'none', display: 'flex' }}>
            <styled.span {...tile} w="full"><IconRing icon={x.icon} size={40} /><span>{x.label}</span></styled.span>
          </Link>
        ))}
        <styled.button type="button" onClick={() => void logout()} {...tile}>
          <IconRing icon={SignOut} size={40} /><span>{t('settings.logout')}</span>
        </styled.button>
      </styled.div>
    </styled.div>
  )
}
