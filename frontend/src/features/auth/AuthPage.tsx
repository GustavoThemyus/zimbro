import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { ApiError } from '../../lib/api'
import { ArrowRight, SignIn, UserPlus } from '@phosphor-icons/react'
import { Monogram } from '../../components/Monogram'
import { Button, Field, Input, Muted, PasswordInput } from '../../components/ui'

export function AuthPage() {
  const { t, i18n } = useTranslation()
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  /** One distinct, specific message per failure. Checked locally first, then by what the server or network says. */
  function localError(): string | null {
    if (reg && !name.trim()) return t('auth.errors.name_required')
    if (!email.trim()) return t('auth.errors.email_required')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return t('auth.errors.email_invalid')
    if (!password) return t('auth.errors.password_required')
    if (reg && password.length < 8) return t('auth.errors.password_short')
    return null
  }

  function serverError(err: unknown): string {
    if (!(err instanceof ApiError)) return t('auth.errors.network') // fetch failed: server down, offline or blocked
    if (err.status === 401) return t('auth.errors.bad_credentials')
    if (err.status === 409) return t('auth.errors.email_taken')
    if (err.status === 429) return t('auth.errors.rate_limited')
    if (err.status === 403) return t('auth.errors.forbidden')
    if (err.status >= 500) return t('auth.errors.server')
    if (err.field === 'email') return t('auth.errors.email_invalid')
    if (err.field === 'password') return t('auth.errors.password_short')
    if (err.field === 'displayName') return t('auth.errors.name_invalid')
    return t('auth.errors.validation')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const invalid = localError()
    if (invalid) { setError(invalid); return }
    setError(null)
    setBusy(true)
    try {
      if (mode === 'login') await login(email.trim(), password)
      else await register({ email: email.trim(), password, displayName: name.trim(), language: i18n.language === 'en' ? 'en' : 'pt-BR' })
    } catch (err) {
      setError(serverError(err))
    } finally {
      setBusy(false)
    }
  }

  const reg = mode === 'register'
  return (
    <styled.main minH="100dvh" display="flex" alignItems="center" justifyContent="center" p="4" >
      <styled.div w="full" maxW="350px" display="flex" flexDirection="column" gap="6">
        <styled.div display="flex" flexDirection="column" alignItems="center" gap="7" textAlign="center">
          <styled.div style={{ color: 'var(--accent)' }}><Monogram size={64} /></styled.div>
          <styled.h1 fontFamily="mono" fontSize="28px" fontWeight="400" letterSpacing="-0.04em" lineHeight="1.1" color="gray.default">Zimbro</styled.h1>
        </styled.div>
        <styled.div display="flex" flexDirection="column" gap="5" mt="-3">
          <Muted textAlign="center">{reg ? t('auth.registerSubtitle') : t('auth.loginSubtitle')}</Muted>
          <Button variant="outline" w="full" icon={reg ? <SignIn size={18} weight="light" aria-hidden /> : <UserPlus size={18} weight="light" aria-hidden />}
            onClick={() => { setMode(reg ? 'login' : 'register'); setError(null) }}>
            {reg ? t('auth.signInNow') : t('auth.createAccount')}
          </Button>
        </styled.div>
        <styled.div h="1px" bg="hairline" style={{ opacity: 0.8 }} role="presentation" />
        <div>
          <styled.form onSubmit={submit} noValidate display="flex" flexDirection="column" gap="4">
            {reg && (
              <Field label={t('auth.name')}>
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="nickname" />
              </Field>
            )}
            <Field label={t('auth.email')}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" inputMode="email" />
            </Field>
            <Field label={t('auth.password')} hint={reg ? t('auth.passwordHint') : undefined}>
              <PasswordInput showLabel={t('auth.showPassword')} hideLabel={t('auth.hidePassword')} value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete={reg ? 'new-password' : 'current-password'} />
            </Field>
            {error && <styled.p role="alert" color="negative" fontSize="sm">{error}</styled.p>}
            <Button type="submit" variant="solid" className="btn-accent" borderRadius="control" w="full" disabled={busy} mt="2">
              {reg ? t('auth.register') : t('auth.continue')} <ArrowRight size={16} weight="regular" aria-hidden />
            </Button>
          </styled.form>
        </div>
        <styled.p textAlign="center" fontSize="sm" color="gray.12">
          {reg ? t('auth.haveAccount') : t('auth.noAccount')}{' '}
          <styled.button type="button" className="link-accent" cursor="pointer" bg="transparent" borderWidth="0" p="0" fontSize="sm" color="gray.12"
            onClick={() => { setMode(reg ? 'login' : 'register'); setError(null) }}>
            {reg ? t('auth.signInNow') : t('auth.createNow')}
          </styled.button>
        </styled.p>
      </styled.div>
    </styled.main>
  )
}
