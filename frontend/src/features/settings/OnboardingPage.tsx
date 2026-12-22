import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { Button, Card, Display, Eyebrow, Muted } from '../../components/ui'
import { AppearanceSection, CurrenciesSection, TimeSection } from './sections'

export function OnboardingPage() {
  const { t } = useTranslation()
  const { saveSettings } = useAuth()
  const [busy, setBusy] = useState(false)
  return (
    <styled.main minH="100dvh" p="4" display="flex" justifyContent="center">
      <styled.div w="full" maxW="560px" display="flex" flexDirection="column" gap="4" py="6">
        <Display size="lg">{t('onboarding.title')}</Display>
        <Muted mb="2">{t('onboarding.subtitle')}</Muted>
        <Card><Eyebrow mb="4">{t('onboarding.appearance')}</Eyebrow><AppearanceSection /></Card>
        <Card><Eyebrow mb="2">{t('onboarding.currencies')}</Eyebrow><Muted mb="4">{t('onboarding.currenciesHelp')}</Muted><CurrenciesSection /></Card>
        <Card><Eyebrow mb="2">{t('onboarding.day')}</Eyebrow><Muted mb="4">{t('onboarding.dayHelp')}</Muted><TimeSection /></Card>
        <Button variant="solid" disabled={busy} onClick={async () => { setBusy(true); try { await saveSettings({ onboarded: true }) } finally { setBusy(false) } }}>
          {t('common.done')}
        </Button>
      </styled.div>
    </styled.main>
  )
}
