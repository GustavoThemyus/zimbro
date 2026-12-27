import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Barbell, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { optimistic, without } from '../../lib/optimistic'
import type { TrRoutine } from '../../lib/types'
import { Button, ButtonRow, Card, Eyebrow, Field, Input, Muted, Sheet, EmptyState } from '../../components/ui'
import { AiSuggest } from '../ai/Suggest'
import { useRefresh, useRoutines } from './common'
import { BodyMap } from '../../components/body/BodyMap'

/**
 * The routine's exercises, one per line, each line labelled "Exercício 1:", "Exercício 2:"… in a column beside it.
 * Lines don't wrap (they scroll sideways) so every label stays level with its line; the column scrolls with the text.
 */
function NumberedLines({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { t } = useTranslation()
  const gutter = useRef<HTMLDivElement>(null)
  const lines = value.split('\n')
  return (
    <div className="numbered-field edge-field">
      <div className="numbered-gutter" ref={gutter} aria-hidden>
        {lines.map((_, i) => <div key={i}>{t('training.exerciseN', { n: i + 1 })}</div>)}
      </div>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} rows={8} wrap="off" spellCheck={false}
        onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop }} />
    </div>
  )
}

function RoutineForm({ routine, onDone }: { routine: TrRoutine | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [name, setName] = useState(routine?.name ?? '')
  const [text, setText] = useState(routine?.exercises.map((e) => e.name).join('\n') ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!name.trim()) return setError(t('training.nameRequired'))
    const exercises = text.split('\n').map((s) => s.trim()).filter(Boolean)
    try {
      await api(routine ? `/api/training/routines/${routine.id}` : '/api/training/routines', { method: routine ? 'PUT' : 'POST', json: { name: name.trim(), exercises } })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!routine || !(await confirm(t('training.deleteRoutineConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(['training'], routine.id)], () => api(`/api/training/routines/${routine.id}`, { method: 'DELETE' }).then(() => true))) void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('training.routineName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Treino A" /></Field>
      <Field label={t('training.exercisesOnePerLine')}>
        <NumberedLines value={text} onChange={setText} label={t('training.exercisesOnePerLine')} />
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('training.save')}</Button>
        {routine && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

/** The routine's muscles at a glance: main in one, helping in any other exercise. */
function RoutineMap({ r }: { r: TrRoutine }) {
  const primary = [...new Set(r.exercises.flatMap((e) => e.primary))]
  const secondary = [...new Set(r.exercises.flatMap((e) => e.secondary))].filter((m) => !primary.includes(m))
  if (!primary.length && !secondary.length) return null
  return <styled.span flexShrink={0} w="64px"><BodyMap primary={primary} secondary={secondary} width={64} /></styled.span>
}

export function RoutinesTab() {
  const { t } = useTranslation()
  const { data } = useRoutines()
  const [editing, setEditing] = useState<TrRoutine | 'new' | null>(null)
  const refresh = useRefresh()
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      {(data ?? []).length === 0 && <EmptyState icon={Barbell}>{t('training.routinesEmpty')}</EmptyState>}
      <CardGrid>
        {(data ?? []).map((r) => (
          <Card key={r.id} className="edge-host">
            <styled.button type="button" onClick={() => setEditing(r)} className="edge-opener" bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" w="full" p="0" display="flex" gap="4" alignItems="flex-start">
              <styled.span flex="1" minW="0">
                <Eyebrow mb="2">{r.name}</Eyebrow>
                <Muted fontSize="13px">{r.exercises.map((e) => e.name).join(' · ') || t('training.noExercises')}</Muted>
              </styled.span>
              {r.exercises.length > 0 && <RoutineMap r={r} />}
            </styled.button>
          </Card>
        ))}
      </CardGrid>
      <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('training.newRoutine')}</Button>
      <AiSuggest module="TRAINING" onSaved={() => void refresh()} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('training.newRoutine') : t('training.editRoutine')}>
        {editing !== null && <RoutineForm routine={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </styled.div>
  )
}
