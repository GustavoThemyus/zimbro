import type { TFunction } from 'i18next'
import { useAuth } from '../../app/AuthContext'
import { ApiError } from '../../lib/api'
import type { AiModule } from '../../lib/types'

/** True when the user turned AI on for this module (it is off by default). */
export function useAiOn(module: AiModule | 'SUMMARY' | 'FOOD'): boolean {
  const { me } = useAuth()
  const s = me?.settings
  if (!s) return false
  return module === 'FINANCE' ? s.aiFinance : module === 'ROUTINE' ? s.aiRoutine : module === 'TRAINING' ? s.aiTraining : module === 'FOOD' ? s.aiFood : s.aiClosing
}

export function aiError(t: TFunction, e: unknown): string {
  if (e instanceof ApiError) {
    const key = ({ ai_unavailable: 'unavailable', ai_limit: 'limit', ai_failed: 'failed', ai_unparseable: 'unparseable', ai_no_modules: 'noModules', ai_disabled: 'disabled' } as Record<string, string>)[e.code]
    if (key) return t(`ai.errors.${key}`)
    return e.message
  }
  return t('auth.errors.network')
}
