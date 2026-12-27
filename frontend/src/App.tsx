import { Navigate, Route, Routes } from 'react-router-dom'
import { AppSkeleton } from './components/skeletons'
import { useAuth } from './app/AuthContext'
import { Shell } from './components/layout/Shell'
import { AuthPage } from './features/auth/AuthPage'
import { ClosingPage } from './features/closing/ClosingPage'
import { HomePage } from './features/home/HomePage'
import { RoutinePage } from './features/routine/RoutinePage'
import { TrainingPage } from './features/training/TrainingPage'
import { NutritionPage } from './features/nutrition/NutritionPage'
import { OnboardingPage } from './features/settings/OnboardingPage'
import { FinancePage } from './features/finance/FinancePage'
import { MorePage } from './features/settings/MorePage'
import { SettingsPage } from './features/settings/SettingsPage'
import { ProgressPage } from './features/achievements/ProgressPage'
import { GoalsPage } from './features/goals/GoalsPage'

export default function App() {
  const { status, me } = useAuth()

  if (status === 'loading') {
    return <AppSkeleton />
  }
  if (status === 'anon' || !me) return <AuthPage />
  if (!me.settings.onboarded) return <OnboardingPage />

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<HomePage />} />
        <Route path="financeiro" element={<FinancePage />} />
        <Route path="rotina" element={<RoutinePage />} />
        <Route path="treino" element={<TrainingPage />} />
        <Route path="alimentacao" element={<NutritionPage />} />
        <Route path="fechamento" element={<ClosingPage />} />
        <Route path="conquistas" element={<ProgressPage />} />
        <Route path="metas" element={<GoalsPage />} />
        <Route path="mais" element={<MorePage />} />
        <Route path="mais/:section" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
