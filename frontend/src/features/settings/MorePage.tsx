import { Backpack, Flag, ForkKnife, Gift, Medal, SignOut, Storefront, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useAuth } from '../../app/AuthContext'
import { Button, Card, Display, Eyebrow, Field, IconRing, Muted, PasswordInput, RowLink, Sheet } from '../../components/ui'
import { ApiError } from '../../lib/api'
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
        <RowLink to="/alimentacao" icon={<IconRing icon={ForkKnife} size={40} framed />} title={t('nutrition.title')} desc={t('more.desc.food')} />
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
      <styled.button type="button" onClick={() => void logout()} className="edge edge-hot card-glass" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '280px' }} display="flex" alignItems="center" gap="3" minH="60px" px="4"
        borderRadius="card" bg="surface.card" borderWidth="0" cursor="pointer" color="negative" fontSize="15px" textAlign="left">
        <SignOut size={20} weight="light" aria-hidden />{t('settings.logout')}
      </styled.button>
      <DeleteAccount />
    </styled.div>
  )
}

/** Quiet link under "Sair"; the sheet explains what is lost and asks the password again before erasing. */
function DeleteAccount() {
  const { t } = useTranslation()
  const { deleteAccount } = useAuth()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const close = () => { setOpen(false); setPassword(''); setError(null) }
  const submit = async () => {
    if (!password) return setError(t('deleteAccount.wrong'))
    setBusy(true); setError(null)
    try { await deleteAccount(password) } catch (e) {
      setError(e instanceof ApiError && e.status === 403 ? t('deleteAccount.wrong') : e instanceof ApiError ? e.message : t('auth.errors.network'))
      setBusy(false)
    }
  }
  return (
    <>
      <styled.button type="button" onClick={() => setOpen(true)} alignSelf={{ base: 'center', lg: 'flex-start' }} display="inline-flex" alignItems="center" gap="2"
        minH="44px" px="3" bg="transparent" borderWidth="0" cursor="pointer" color="muted" fontSize="13px" borderRadius="control"
        _hover={{ color: 'negative' }} _focusVisible={{ outline: '1px solid var(--focus)' }}>
        <Trash size={16} weight="light" aria-hidden />{t('deleteAccount.open')}
      </styled.button>
      <Sheet open={open} onClose={close} title={t('deleteAccount.title')}>
        <styled.form display="flex" flexDirection="column" gap="4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <Muted fontSize="14px" lineHeight="1.5">{t('deleteAccount.body')}</Muted>
          <Field label={t('deleteAccount.password')}>
            <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} value={password} autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <styled.p role="alert" fontSize="13px" color="negative">{error}</styled.p>}
          <styled.div display="flex" flexDirection={{ base: 'column-reverse', sm: 'row' }} gap="2" justifyContent="flex-end">
            <Button type="button" variant="outline" onClick={close}>{t('deleteAccount.cancel')}</Button>
            <Button type="submit" className="btn-danger" disabled={busy}>{t('deleteAccount.confirm')}</Button>
          </styled.div>
        </styled.form>
      </Sheet>
    </>
  )
}
