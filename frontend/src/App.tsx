import { Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from './app/AuthContext'
import { Shell } from './components/layout/Shell'
import { AuthPage } from './features/auth/AuthPage'
import { ClosingPage } from './features/closing/ClosingPage'
import { HomePage } from './features/home/HomePage'
import { ModulePage } from './features/modules/ModulePage'
import { RoutinePage } from './features/routine/RoutinePage'
import { OnboardingPage } from './features/settings/OnboardingPage'
import { FinancePage } from './features/finance/FinancePage'
import { MorePage } from './features/settings/MorePage'
import { SettingsPage } from './features/settings/SettingsPage'

export default function App() {
  const { status, me } = useAuth()
  const { t } = useTranslation()

  if (status === 'loading') {
    return (
      <styled.div minH="100dvh" bg="surface.void" display="flex" alignItems="center" justifyContent="center" color="muted" role="status">
        {t('common.loading')}
      </styled.div>
    )
  }
  if (status === 'anon' || !me) return <AuthPage />
  if (!me.settings.onboarded) return <OnboardingPage />

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<HomePage />} />
        <Route path="financeiro" element={<FinancePage />} />
        <Route path="rotina" element={<RoutinePage />} />
        <Route path="treino" element={<ModulePage module="training" />} />
        <Route path="fechamento" element={<ClosingPage />} />
        <Route path="mais" element={<MorePage />} />
        <Route path="mais/:section" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
