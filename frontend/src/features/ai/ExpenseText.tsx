import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Sparkle } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { AiExpenseDraft } from '../../lib/types'
import { Button, Input, Muted } from '../../components/ui'
import { aiError, useAiOn } from './useAi'

/** "mercado 89,90 no nubank" -> a filled-in entry form the user reviews. Nothing is saved here. */
export function ExpenseText({ onDraft }: { onDraft: (d: AiExpenseDraft) => void }) {
  const { t } = useTranslation()
  const on = useAiOn('FINANCE')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!on) return null
  const run = async () => {
    if (!text.trim()) return
    setBusy(true); setError(null)
    try { onDraft(await api<AiExpenseDraft>('/api/ai/expense', { method: 'POST', json: { text } })); setText('') }
    catch (e) { setError(aiError(t, e)) } finally { setBusy(false) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="2">
      <styled.div display="grid" gridTemplateColumns="1fr auto" gap="2">
        <Input aria-label={t('ai.expenseLabel')} placeholder={t('ai.expensePlaceholder')} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void run() } }} />
        <Button variant="outline" icon={<Sparkle size={18} weight="light" aria-hidden />} onClick={run} disabled={busy || !text.trim()}>{busy ? t('ai.thinking') : t('ai.fill')}</Button>
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
    </styled.div>
  )
}
