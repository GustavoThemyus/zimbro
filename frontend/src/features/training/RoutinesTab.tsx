import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Barbell, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import type { TrRoutine } from '../../lib/types'
import { Button, ButtonRow, Card, Eyebrow, Field, Input, Muted, Sheet, EmptyState } from '../../components/ui'
import { AiSuggest } from '../ai/Suggest'
import { useRefresh, useRoutines } from './common'

function RoutineForm({ routine, onDone }: { routine: TrRoutine | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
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
    await api(`/api/training/routines/${routine.id}`, { method: 'DELETE' }); onDone(); void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('training.routineName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Treino A" /></Field>
      <Field label={t('training.exercisesOnePerLine')}>
        <styled.textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className="edge-field" w="full" borderRadius="control" borderWidth="0" bg="surface.panel" color="inherit" p="3" fontSize="15px" resize="vertical" fontFamily="inherit" />
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('training.save')}</Button>
        {routine && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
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
          <Card key={r.id}>
            <styled.button type="button" onClick={() => setEditing(r)} bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" w="full" p="0">
              <Eyebrow mb="2">{r.name}</Eyebrow>
              <Muted fontSize="13px">{r.exercises.map((e) => e.name).join(' · ') || t('training.noExercises')}</Muted>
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
