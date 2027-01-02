import { StrictMode } from 'react'
import { keepCache, restoreCache } from './lib/persistCache'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter/opsz.css'
import '@fontsource/barlow-semi-condensed/600.css'
import '@fontsource-variable/instrument-sans'
import './index.css'
import { languageReady } from './i18n'
import App from './App'
import { AuthProvider } from './app/AuthContext'
import { installPaletteStyles } from './features/look/palettes'

installPaletteStyles()
import { ConfirmProvider } from './components/ui/Confirm'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 30_000, gcTime: 24 * 60 * 60_000 } } })
restoreCache(queryClient)
keepCache(queryClient)

void languageReady.then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ConfirmProvider>
          <App />
          </ConfirmProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
))
