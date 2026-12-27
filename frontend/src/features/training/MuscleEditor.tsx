import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowCounterClockwise, Sparkle } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { BodyMap, MUSCLES, type Muscle } from '../../components/body/BodyMap'
import { api, ApiError } from '../../lib/api'
import type { TrExercise } from '../../lib/types'
import { Button, ButtonRow, Chip, Muted, Sheet } from '../../components/ui'
import { aiError, useAiOn } from '../ai/useAi'
import { useRefresh } from './common'

/** Tapping cycles a muscle: not worked → main → helps → not worked. */
function cycle(m: Muscle, primary: string[], secondary: string[]): [string[], string[]] {
  if (primary.includes(m)) return [primary.filter((x) => x !== m), [...secondary, m]]
  if (secondary.includes(m)) return [primary, secondary.filter((x) => x !== m)]
  return [[...primary, m], secondary]
}

function Editor({ exercise, onDone }: { exercise: TrExercise; onDone: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const aiOn = useAiOn('TRAINING')
  const [primary, setPrimary] = useState(exercise.primary)
  const [secondary, setSecondary] = useState(exercise.secondary)
  const [source, setSource] = useState(exercise.musclesSource)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const toggle = (m: Muscle) => { const [p, s] = cycle(m, primary, secondary); setPrimary(p); setSecondary(s) }
  const apply = (e: TrExercise) => { setPrimary(e.primary); setSecondary(e.secondary); setSource(e.musclesSource) }

  async function run(f: () => Promise<TrExercise>, close: boolean) {
    setBusy(true); setError(null)
    try { const e = await f(); apply(e); await refresh(); if (close) onDone() }
    catch (e) { setError(aiError(t, e) || (e instanceof ApiError ? e.message : t('auth.errors.network'))) }
    finally { setBusy(false) }
  }
  const save = () => run(() => api<TrExercise>(`/api/training/exercises/${exercise.id}/muscles`, { method: 'PUT', json: { primary, secondary } }), true)
  const auto = () => run(() => api<TrExercise>(`/api/training/exercises/${exercise.id}/muscles`, { method: 'PUT', json: { auto: true } }), false)
  const ai = () => run(() => api<TrExercise>('/api/ai/exercise-muscles', { method: 'POST', json: { exerciseId: exercise.id } }), false)
  const state = (m: Muscle) => primary.includes(m) ? 'primary' : secondary.includes(m) ? 'secondary' : 'none'

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3" flexWrap="wrap">
        <styled.p fontSize="17px" fontWeight="600">{exercise.name}</styled.p>
        <Muted fontSize="12px">{t(`muscles.source.${source}`)}</Muted>
      </styled.div>
      <styled.div display="flex" justifyContent="center" py="2">
        <BodyMap primary={primary} secondary={secondary} width="min(100%, 320px)" onToggle={toggle} />
      </styled.div>
      <styled.div display="flex" gap="4" justifyContent="center" fontSize="12px" color="muted">
        <styled.span display="inline-flex" alignItems="center" gap="1.5"><styled.span w="10px" h="10px" borderRadius="3px" style={{ background: 'var(--accent)' }} />{t('muscles.primary')}</styled.span>
        <styled.span display="inline-flex" alignItems="center" gap="1.5"><styled.span w="10px" h="10px" borderRadius="3px" style={{ background: 'var(--body-help)' }} />{t('muscles.secondary')}</styled.span>
      </styled.div>
      <Muted fontSize="13px">{t('muscles.tapHint')}</Muted>
      <styled.div role="group" aria-label={t('muscles.edit')} display="flex" flexWrap="wrap" gap="2">
        {MUSCLES.map((m) => {
          const st = state(m)
          return (
            <Chip key={m} active={st !== 'none'} onClick={() => toggle(m)} aria-pressed={undefined}
              aria-label={`${t(`muscles.${m}`)}: ${t(`muscles.${st}`)}`}>
              <styled.span w="8px" h="8px" borderRadius="full" style={{ background: st === 'primary' ? 'var(--accent)' : st === 'secondary' ? 'var(--body-help)' : 'var(--colors-hairline-strong)' }} />
              {t(`muscles.${m}`)}
            </Chip>
          )
        })}
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={() => void save()} disabled={busy}>{t('finance.save')}</Button>
        {aiOn && <Button variant="outline" icon={<Sparkle size={20} weight="light" aria-hidden />} onClick={() => void ai()} disabled={busy}>{t('muscles.ai')}</Button>}
        {source !== 'AUTO' && <Button variant="outline" icon={<ArrowCounterClockwise size={20} weight="light" aria-hidden />} onClick={() => void auto()} disabled={busy}>{t('muscles.auto')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function MuscleEditorSheet({ exercise, onClose }: { exercise: TrExercise | null; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Sheet open={exercise !== null} onClose={onClose} title={t('muscles.edit')}>
      {exercise && <Editor key={exercise.id} exercise={exercise} onDone={onClose} />}
    </Sheet>
  )
}

/** A small figure beside an exercise; tapping it opens the editor. */
export function MuscleThumb({ exercise, onOpen, size = 26 }: { exercise: TrExercise; onOpen?: () => void; size?: number }) {
  const { t } = useTranslation()
  const map = <BodyMap primary={exercise.primary} secondary={exercise.secondary} view="auto" width={size} />
  if (!onOpen) return map
  return (
    <styled.button type="button" onClick={onOpen} aria-label={`${t('muscles.adjust')}: ${exercise.name}`} bg="transparent" borderWidth="0" p="1" cursor="pointer"
      display="inline-flex" alignItems="center" justifyContent="center" minW="44px" minH="44px" borderRadius="control" className="thumb-btn edge-row">
      {map}
    </styled.button>
  )
}
