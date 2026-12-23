import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Sparkle } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { AiModule } from '../../lib/types'
import { Button, Card, Eyebrow, Muted } from '../../components/ui'
import { aiError, useAiOn } from './useAi'

const hintKey = { FINANCE: 'ai.hintFinance', ROUTINE: 'ai.hintRoutine', TRAINING: 'ai.hintTraining' } as const

/** "Analyse with AI" card: one tap, a short text, nothing saved. */
export function AiInsightCard({ module }: { module: AiModule }) {
  const { t } = useTranslation()
  const on = useAiOn(module)
  const qc = useQueryClient()
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!on) return null
  const run = async () => {
    setBusy(true); setError(null)
    try { setText((await api<{ text: string }>('/api/ai/insight', { method: 'POST', json: { module } })).text); void qc.invalidateQueries({ queryKey: ['ai'] }) }
    catch (e) { setError(aiError(t, e)) } finally { setBusy(false) }
  }
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
        <Eyebrow>{t('ai.title')}</Eyebrow>
        <Button size="sm" variant="outline" icon={<Sparkle size={20} weight="light" aria-hidden />} onClick={run} disabled={busy}>{busy ? t('ai.thinking') : t('ai.analyse')}</Button>
      </styled.div>
      {text && <styled.p mt="3" fontSize="15px" lineHeight="1.6" maxW="70ch" whiteSpace="pre-wrap">{text}</styled.p>}
      {error && <Muted role="alert" color="negative" mt="3">{error}</Muted>}
      <Muted fontSize="12px" mt="3">{t(hintKey[module])}</Muted>
    </Card>
  )
}

/** Weekly summary across the areas that have AI on, shown on Home. The last one of the week is kept. */
export function AiWeeklyCard() {
  const { t } = useTranslation()
  const on = useAiOn('SUMMARY')
  const qc = useQueryClient()
  const cached = useQuery({ queryKey: ['ai', 'weekly'], enabled: on, queryFn: () => api<{ text: string | null }>('/api/ai/weekly') })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!on) return null
  const run = async () => {
    setBusy(true); setError(null)
    try { await api('/api/ai/weekly', { method: 'POST' }); await qc.invalidateQueries({ queryKey: ['ai'] }) }
    catch (e) { setError(aiError(t, e)) } finally { setBusy(false) }
  }
  const text = cached.data?.text
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
        <Eyebrow>{t('ai.weeklyTitle')}</Eyebrow>
        <Button size="sm" variant="outline" icon={<Sparkle size={20} weight="light" aria-hidden />} onClick={run} disabled={busy}>{busy ? t('ai.thinking') : text ? t('ai.refresh') : t('ai.generate')}</Button>
      </styled.div>
      {text && <styled.p mt="3" fontSize="15px" lineHeight="1.6" maxW="70ch" whiteSpace="pre-wrap">{text}</styled.p>}
      {error && <Muted role="alert" color="negative" mt="3">{error}</Muted>}
      {!text && !error && <Muted fontSize="13px" mt="3">{t('ai.weeklyEmpty')}</Muted>}
    </Card>
  )
}
