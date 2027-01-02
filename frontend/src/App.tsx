import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppSkeleton } from './components/skeletons'
import { useAuth } from './app/AuthContext'
import { Shell } from './components/layout/Shell'

/* Each screen is its own chunk, so the first paint only downloads the screen it needs.
   The rest are fetched while the browser is idle (see below), so moving between tabs stays instant. */
const pages = {
  auth: () => import('./features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
  onboarding: () => import('./features/settings/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
  home: () => import('./features/home/HomePage').then((m) => ({ default: m.HomePage })),
  dateField: () => import('./components/ui/DateField'),
  finance: () => import('./features/finance/FinancePage').then((m) => ({ default: m.FinancePage })),
  cardDesigns: () => import('./features/finance/CardDesigns').then((m) => ({ default: m.CardDesignsPage })),
  edgeLab: () => import('./features/lab/EdgeLab').then((m) => ({ default: m.EdgeLabPage })),
  routine: () => import('./features/routine/RoutinePage').then((m) => ({ default: m.RoutinePage })),
  training: () => import('./features/training/TrainingPage').then((m) => ({ default: m.TrainingPage })),
  nutrition: () => import('./features/nutrition/NutritionPage').then((m) => ({ default: m.NutritionPage })),
  closing: () => import('./features/closing/ClosingPage').then((m) => ({ default: m.ClosingPage })),
  progress: () => import('./features/achievements/ProgressPage').then((m) => ({ default: m.ProgressPage })),
  goals: () => import('./features/goals/GoalsPage').then((m) => ({ default: m.GoalsPage })),
  more: () => import('./features/settings/MorePage').then((m) => ({ default: m.MorePage })),
  settings: () => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
}

const AuthPage = lazy(pages.auth)
const OnboardingPage = lazy(pages.onboarding)
const HomePage = lazy(pages.home)
const CardDesignsPage = lazy(pages.cardDesigns)
const EdgeLabPage = lazy(pages.edgeLab)
const FinancePage = lazy(pages.finance)
const RoutinePage = lazy(pages.routine)
const TrainingPage = lazy(pages.training)
const NutritionPage = lazy(pages.nutrition)
const ClosingPage = lazy(pages.closing)
const ProgressPage = lazy(pages.progress)
const GoalsPage = lazy(pages.goals)
const MorePage = lazy(pages.more)
const SettingsPage = lazy(pages.settings)

/** Once signed in, warm up every screen's chunk in the background. */
function usePrefetchScreens(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const run = () => { for (const load of Object.values(pages)) void load().catch(() => {}) }
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(run, 1500)
    return () => clearTimeout(id)
  }, [enabled])
}

export default function App() {
  const { status, me } = useAuth()
  const ready = status !== 'loading' && status !== 'anon' && !!me && me.settings.onboarded
  usePrefetchScreens(ready)

  if (status === 'loading') {
    return <AppSkeleton />
  }
  if (status === 'anon' || !me) return <Suspense fallback={<AppSkeleton />}><AuthPage /></Suspense>
  if (!me.settings.onboarded) return <Suspense fallback={<AppSkeleton />}><OnboardingPage /></Suspense>

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<HomePage />} />
        <Route path="financeiro" element={<FinancePage />} />
        <Route path="cartoes/desenhos" element={<CardDesignsPage />} />
        <Route path="lab/bordas" element={<EdgeLabPage />} />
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
