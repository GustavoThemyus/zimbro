import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CheckSquareOffset, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ListSkeleton } from '../../components/skeletons'
import { ApiError, api } from '../../lib/api'
import type { FinReward, RoutineOverview, RoutineTask, TaskPriority } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Eyebrow, Field, Input, Muted, NativeSelect, Sheet, CheckBall, EmptyState } from '../../components/ui'
import { useOverview, useRefresh } from './common'

function TaskForm({ task, onDone }: { task: RoutineTask | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const refresh = useRefresh()
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'NORMAL')
  const [dueOn, setDueOn] = useState(task?.dueOn ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!title.trim()) return setError(t('routine.nameRequired'))
    try {
      await api(task ? `/api/routine/tasks/${task.id}` : '/api/routine/tasks', { method: task ? 'PUT' : 'POST', json: { title: title.trim(), notes, priority, dueOn: dueOn || null } })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!task || !(await confirm(t('routine.deleteTaskConfirm')))) return
    const key = ['routine', 'overview']
    const prev = qc.getQueryData<RoutineOverview>(key)
    if (prev) qc.setQueryData<RoutineOverview>(key, { ...prev, tasks: prev.tasks.filter((x) => x.id !== task.id) })
    onDone()
    try { await api(`/api/routine/tasks/${task.id}`, { method: 'DELETE' }) } catch { if (prev) qc.setQueryData(key, prev) }
    void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('routine.taskTitle')}><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></Field>
      <Field label={t('routine.priority')}>
        <NativeSelect value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
          <option value="LOW">{t('routine.prio.LOW')}</option><option value="NORMAL">{t('routine.prio.NORMAL')}</option><option value="HIGH">{t('routine.prio.HIGH')}</option>
        </NativeSelect>
      </Field>
      <Field label={t('routine.dueOn')}><Input type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></Field>
      <Field label={t('routine.notes')}><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {task && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function TasksTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useOverview()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<RoutineTask | 'new' | null>(null)
  if (!data) return <ListSkeleton rows={4} />
  const open = data.tasks.filter((x) => !x.doneOn), done = data.tasks.filter((x) => x.doneOn)
  const fmt = (d: string) => new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: 'short' }).format(new Date(`${d}T12:00:00`))

  const toggle = async (x: RoutineTask) => {
    const key = ['routine', 'overview']
    const before = qc.getQueryData<RoutineOverview>(key)
    const today = data.today
    if (before) qc.setQueryData(key, { ...before, tasks: before.tasks.map((y) => (y.id === x.id ? { ...y, doneOn: x.doneOn ? null : today } : y)) })
    try {
      if (x.doneOn) await api(`/api/routine/tasks/${x.id}/reopen`, { method: 'POST' })
      else { const r = await api<{ reward: FinReward }>(`/api/routine/tasks/${x.id}/complete`, { method: 'POST' }); onReward(r.reward) }
      void refresh()
    } catch { if (before) qc.setQueryData(key, before) }
  }
  const row = (x: RoutineTask) => (
    <styled.div key={x.id} display="flex" alignItems="center" gap="3" py="2">
      <styled.button type="button" role="checkbox" aria-checked={!!x.doneOn} aria-label={x.title} onClick={() => toggle(x)} bg="transparent" borderWidth="0" p="0" cursor="pointer" flexShrink="0" display="grid" placeItems="center" w="44px" h="44px">
        <CheckBall checked={!!x.doneOn} size={32} />
      </styled.button>
      <styled.button type="button" onClick={() => setEditing(x)} bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" minW="0" p="0">
        <styled.p fontSize="15px" textDecoration={x.doneOn ? 'line-through' : 'none'} color={x.doneOn ? 'muted' : 'inherit'} truncate>{x.title}</styled.p>
        {x.dueOn && <styled.span fontSize="12px" color={x.overdue ? 'negative' : 'muted'}>{x.overdue ? `${t('routine.overdue')} · ` : ''}{fmt(x.dueOn)}</styled.span>}
      </styled.button>
      {x.priority === 'HIGH' && !x.doneOn && <Badge tone="negative">{t('routine.prio.HIGH')}</Badge>}
    </styled.div>
  )
  return (
    <>
    <TwoCol main={
      <Card>
        <Eyebrow mb="2">{t('routine.tasksOpen')}</Eyebrow>
        {open.length === 0 ? <EmptyState icon={CheckSquareOffset}>{t('routine.tasksEmpty')}</EmptyState> : open.map(row)}
      </Card>
    } aside={<>
      <Button variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('routine.newTask')}</Button>
      {done.length > 0 && <Card><Eyebrow mb="2">{t('routine.tasksDone')}</Eyebrow>{done.map(row)}</Card>}
    </>} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('routine.newTask') : t('routine.editTask')}>
        {editing !== null && <TaskForm task={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
