import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, Sparkle } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import type { AiModule, AiSuggestion } from '../../lib/types'
import { Button, Card, Eyebrow, Field, Input, Muted, NativeSelect } from '../../components/ui'
import { aiError, useAiOn } from './useAi'

/** Asks the AI for routines (training) or habits (routine). Results are drafts: each one is saved only when the user taps it. */
export function AiSuggest({ module, onSaved }: { module: Extract<AiModule, 'TRAINING' | 'ROUTINE'>; onSaved: () => void }) {
  const { t } = useTranslation()
  const on = useAiOn(module)
  const [goal, setGoal] = useState('')
  const [days, setDays] = useState(3)
  const [res, setRes] = useState<AiSuggestion | null>(null)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!on) return null
  const run = async () => {
    if (!goal.trim()) return
    setBusy(true); setError(null); setSaved(new Set())
    try { setRes(await api<AiSuggestion>('/api/ai/suggest', { method: 'POST', json: { module, goal, daysPerWeek: days } })) }
    catch (e) { setError(aiError(t, e)) } finally { setBusy(false) }
  }
  const save = async (key: string, url: string, json: unknown) => {
    await api(url, { method: 'POST', json }); setSaved(new Set(saved).add(key)); onSaved()
  }
  return (
    <Card>
      <Eyebrow mb="3">{t(module === 'TRAINING' ? 'ai.suggestRoutines' : 'ai.suggestHabits')}</Eyebrow>
      <styled.div display="flex" flexDirection="column" gap="3">
        <Field label={t('ai.goal')}><Input value={goal} maxLength={200} onChange={(e) => setGoal(e.target.value)} placeholder={t(module === 'TRAINING' ? 'ai.goalTrainingPh' : 'ai.goalRoutinePh')} /></Field>
        {module === 'TRAINING' && (
          <Field label={t('ai.daysPerWeek')}>
            <NativeSelect value={days} onChange={(e) => setDays(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</NativeSelect>
          </Field>
        )}
        <Button variant="outline" icon={<Sparkle size={20} weight="light" aria-hidden />} onClick={run} disabled={busy || !goal.trim()}>{busy ? t('ai.thinking') : t('ai.suggest')}</Button>
        {error && <Muted role="alert" color="negative">{error}</Muted>}
      </styled.div>
      {res?.routines.map((r) => (
        <styled.div key={r.name} mt="4" display="flex" alignItems="center" gap="3">
          <styled.div flex="1" minW="0"><styled.p fontSize="15px">{r.name}</styled.p><Muted fontSize="12px">{r.exercises.join(' · ')}</Muted></styled.div>
          <Button size="sm" variant="outline" icon={<Plus size={20} weight="light" aria-hidden />} disabled={saved.has(r.name)} onClick={() => save(r.name, '/api/training/routines', { name: r.name, exercises: r.exercises })}>{saved.has(r.name) ? t('ai.added') : t('ai.save')}</Button>
        </styled.div>
      ))}
      {res?.habits.map((h) => (
        <styled.div key={h.name} mt="4" display="flex" alignItems="center" gap="3">
          <styled.div flex="1" minW="0"><styled.p fontSize="15px">{h.name}</styled.p><Muted fontSize="12px">{t(`routine.freq.${h.frequency}`)}{h.frequency === 'TIMES_PER_WEEK' ? ` · ${h.timesPerWeek}x` : ''}</Muted></styled.div>
          <Button size="sm" variant="outline" icon={<Plus size={20} weight="light" aria-hidden />} disabled={saved.has(h.name)}
            onClick={() => save(h.name, '/api/routine/habits', { name: h.name, frequency: h.frequency, timesPerWeek: h.timesPerWeek, weekdays: '1111100' })}>{saved.has(h.name) ? t('ai.added') : t('ai.save')}</Button>
        </styled.div>
      ))}
    </Card>
  )
}
