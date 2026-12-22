import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { ApiError } from '../../lib/api'
import { Monogram } from '../../components/Monogram'
import { Button, Card, Display, Field, Input, Muted, PasswordInput } from '../../components/ui'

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
      <styled.div w="full" maxW="420px" display="flex" flexDirection="column" gap="6">
        <styled.div display="flex" justifyContent="center" color="gray.default"><Monogram size={56} title="Zimbro" /></styled.div>
        <Card>
          <Display>{reg ? t('auth.registerTitle') : t('auth.loginTitle')}</Display>
          <Muted mt="2" mb="6">{reg ? t('auth.registerSubtitle') : t('auth.loginSubtitle')}</Muted>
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
            <Button type="submit" variant="solid" disabled={busy} mt="2">{reg ? t('auth.register') : t('auth.login')}</Button>
          </styled.form>
        </Card>
        <Button variant="ghost" onClick={() => { setMode(reg ? 'login' : 'register'); setError(null) }}>
          {reg ? t('auth.toLogin') : t('auth.toRegister')}
        </Button>
      </styled.div>
    </styled.main>
  )
}
