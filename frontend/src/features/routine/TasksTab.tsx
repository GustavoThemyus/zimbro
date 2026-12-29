import { optimistic, tempId } from '../../lib/optimistic'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, CheckSquareOffset, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ListSkeleton } from '../../components/skeletons'
import { api } from '../../lib/api'
import type { FinReward, RoutineOverview, RoutineTask, TaskPriority } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Eyebrow, Field, Input, Muted, NativeSelect, Segmented, Sheet, CheckBall, EmptyState } from '../../components/ui'
import { WEEKDAY_KEYS, useOverview, useRefresh } from './common'
import { STAGES, dueCounts, stageOf, weekOf, type Stage } from './tasksMath'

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
    // instant: the sheet closes and the task shows at once; the server confirms in the background
    const body = { title: title.trim(), notes, priority, dueOn: dueOn || null }
    const draft: RoutineTask = task ? { ...task, ...body } : { id: tempId(), ...body, doneOn: null, overdue: false, startedOn: null }
    onDone()
    await optimistic(qc, [{ key: ['routine', 'overview'], apply: (o) => {
      const ov = o as RoutineOverview
      return { ...ov, tasks: task ? ov.tasks.map((x) => (x.id === task.id ? draft : x)) : [draft, ...ov.tasks] }
    } }], () => api(task ? `/api/routine/tasks/${task.id}` : '/api/routine/tasks', { method: task ? 'PUT' : 'POST', json: body }))
    void refresh()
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

type TaskView = 'list' | 'board'
const TASK_VIEW_KEY = 'zimbro.tasks.view'

/** Seven days with a dot where open tasks are due; tapping a day filters the tasks by it (tap again to clear). */
function WeekStrip({ today, tasks, day, onDay }: { today: string; tasks: RoutineTask[]; day: string | null; onDay: (d: string | null) => void }) {
  const { t, i18n } = useTranslation()
  const [offset, setOffset] = useState(0)
  const days = weekOf(today, offset)
  const counts = dueCounts(tasks, days)
  const label = (d: string) => new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00`))
  return (
    <styled.div display="flex" alignItems="center" gap="1" mb="3">
      <Button variant="ghost" size="sm" aria-label={t('routine.strip.prev')} onClick={() => setOffset((o) => o - 1)} icon={<CaretLeft size={18} aria-hidden />} px="2" />
      <styled.div role="group" aria-label={t('routine.strip.label', { from: label(days[0]), to: label(days[6]) })} display="grid" gridTemplateColumns="repeat(7, minmax(0, 1fr))" gap="1" flex="1">
        {days.map((d, i) => {
          const on = day === d, isToday = d === today
          return (
            <button key={d} type="button" className="day-pill" aria-pressed={on} data-today={isToday || undefined} onClick={() => onDay(on ? null : d)}
              aria-label={`${label(d)}${counts[d] ? ` · ${t('routine.strip.due', { count: counts[d] })}` : ''}`}>
              <span className="day-pill-wd">{t(`routine.weekday.${WEEKDAY_KEYS[i]}`)}</span>
              <span className="day-pill-n">{Number(d.slice(8))}</span>
              <span className="day-pill-dot" data-on={counts[d] > 0 || undefined} aria-hidden />
            </button>
          )
        })}
      </styled.div>
      <Button variant="ghost" size="sm" aria-label={t('routine.strip.next')} onClick={() => setOffset((o) => o + 1)} icon={<CaretRight size={18} aria-hidden />} px="2" />
    </styled.div>
  )
}

export function TasksTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useOverview()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<RoutineTask | 'new' | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [view, setViewState] = useState<TaskView>(() => (localStorage.getItem(TASK_VIEW_KEY) === 'board' ? 'board' : 'list'))
  const setView = (v: TaskView) => { localStorage.setItem(TASK_VIEW_KEY, v); setViewState(v) }
  if (!data) return <ListSkeleton rows={4} aside />
  const all = day ? data.tasks.filter((x) => x.dueOn === day) : data.tasks
  const open = all.filter((x) => !x.doneOn), done = all.filter((x) => x.doneOn)
  const fmt = (d: string) => new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: 'short' }).format(new Date(`${d}T12:00:00`))

  const key = ['routine', 'overview']
  /** Optimistic move between columns: the screen changes at once, the server confirms (or it goes back). */
  const patchTask = (id: string, p: Partial<RoutineTask>) => {
    const before = qc.getQueryData<RoutineOverview>(key)
    if (before) qc.setQueryData(key, { ...before, tasks: before.tasks.map((y) => (y.id === id ? { ...y, ...p } : y)) })
    return before
  }
  const toggle = async (x: RoutineTask) => {
    const before = patchTask(x.id, { doneOn: x.doneOn ? null : data.today })
    try {
      if (x.doneOn) await api(`/api/routine/tasks/${x.id}/reopen`, { method: 'POST' })
      else { const r = await api<{ reward: FinReward }>(`/api/routine/tasks/${x.id}/complete`, { method: 'POST' }); onReward(r.reward) }
      void refresh()
    } catch { if (before) qc.setQueryData(key, before) }
  }
  const moveTo = async (x: RoutineTask, to: Stage) => {
    const from = stageOf(x)
    if (from === to) return
    if (to === 'done' || from === 'done') return toggle(x)
    const before = patchTask(x.id, { startedOn: to === 'doing' ? data.today : null })
    try { await api(`/api/routine/tasks/${x.id}/start`, { method: 'POST', json: { on: to === 'doing' } }); void refresh() } catch { if (before) qc.setQueryData(key, before) }
  }
  const meta = (x: RoutineTask) => x.dueOn && <styled.span fontSize="12px" color={x.overdue ? 'negative' : 'muted'}>{x.overdue ? `${t('routine.overdue')} · ` : ''}{fmt(x.dueOn)}</styled.span>
  const row = (x: RoutineTask) => (
    <styled.div key={x.id} display="flex" alignItems="center" gap="3" py="2">
      <styled.button type="button" role="checkbox" aria-checked={!!x.doneOn} aria-label={x.title} onClick={() => toggle(x)} bg="transparent" borderWidth="0" p="0" cursor="pointer" flexShrink="0" display="grid" placeItems="center" w="44px" h="44px">
        <CheckBall checked={!!x.doneOn} size={32} className="check-ball check-lg" />
      </styled.button>
      <styled.button type="button" onClick={() => setEditing(x)} className="edge-row" bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" minW="0" px="2" mx="-2" py="1.5" my="-1.5" borderRadius="control">
        <styled.p fontSize="15px" textDecoration={x.doneOn ? 'line-through' : 'none'} color={x.doneOn ? 'muted' : 'inherit'} truncate>{x.title}</styled.p>
        {meta(x)}
      </styled.button>
      {x.startedOn && !x.doneOn && <Badge>{t('routine.board.doing')}</Badge>}
      {x.priority === 'HIGH' && !x.doneOn && <Badge tone="negative">{t('routine.prio.HIGH')}</Badge>}
    </styled.div>
  )
  const card = (x: RoutineTask) => {
    const i = STAGES.indexOf(stageOf(x))
    return (
      <li key={x.id} className="board-card edge-host">
        <styled.button type="button" onClick={() => setEditing(x)} className="edge-opener" bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" p="0" w="full"
          _focusVisible={{ outline: '1px solid var(--focus)' }}>
          <styled.p fontSize="14px" lineClamp="3" textDecoration={x.doneOn ? 'line-through' : 'none'} color={x.doneOn ? 'muted' : 'inherit'}>{x.title}</styled.p>
          <styled.span display="flex" gap="2" alignItems="center" mt="1">{meta(x)}{x.priority === 'HIGH' && !x.doneOn && <Badge tone="negative">{t('routine.prio.HIGH')}</Badge>}</styled.span>
        </styled.button>
        <styled.div display="flex" justifyContent="space-between" mt="2">
          <Button variant="ghost" size="sm" px="2" disabled={i === 0} onClick={() => moveTo(x, STAGES[i - 1])}
            aria-label={i > 0 ? t('routine.board.moveTo', { title: x.title, column: t(`routine.board.${STAGES[i - 1]}`) }) : undefined} icon={<CaretLeft size={18} aria-hidden />} style={{ visibility: i === 0 ? 'hidden' : undefined }} />
          <Button variant="ghost" size="sm" px="2" disabled={i === 2} onClick={() => moveTo(x, STAGES[i + 1])}
            aria-label={i < 2 ? t('routine.board.moveTo', { title: x.title, column: t(`routine.board.${STAGES[i + 1]}`) }) : undefined} icon={<CaretRight size={18} aria-hidden />} style={{ visibility: i === 2 ? 'hidden' : undefined }} />
        </styled.div>
      </li>
    )
  }
  const head = (
    <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="3" flexWrap="wrap">
      <styled.div minW="220px"><Segmented<TaskView> label={t('routine.board.view')} value={view} onChange={setView}
        options={[{ value: 'list', label: t('routine.board.list') }, { value: 'board', label: t('routine.board.board') }]} /></styled.div>
      <Button variant="solid" size="sm" icon={<Plus size={18} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('routine.newTask')}</Button>
    </styled.div>
  )
  const strip = <WeekStrip today={data.today} tasks={data.tasks} day={day} onDay={setDay} />
  const sheet = (
    <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('routine.newTask') : t('routine.editTask')}>
      {editing !== null && <TaskForm task={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
    </Sheet>
  )
  if (view === 'board') {
    return (
      <>
        {head}{strip}
        <div className="task-board">
          {STAGES.map((st) => {
            const items = all.filter((x) => stageOf(x) === st)
            return (
              <section key={st} className="board-col" data-stage={st} aria-label={t(`routine.board.${st}`)}>
                <styled.h3 display="flex" justifyContent="space-between" fontSize="13px" fontWeight="600" mb="2">
                  {t(`routine.board.${st}`)}<styled.span color="muted" fontWeight="400" fontVariantNumeric="tabular-nums">{items.length}</styled.span>
                </styled.h3>
                {items.length === 0 ? <Muted fontSize="12px">{t('routine.board.empty')}</Muted> : <ul className="board-list">{items.map(card)}</ul>}
              </section>
            )
          })}
        </div>
        {sheet}
      </>
    )
  }
  return (
    <>
    {head}
    <TwoCol main={
      <Card>
        {strip}
        <Eyebrow mb="2">{day ? t('routine.strip.on', { day: fmt(day) }) : t('routine.tasksOpen')}</Eyebrow>
        {open.length === 0 ? <EmptyState icon={CheckSquareOffset}>{day ? t('routine.strip.none') : t('routine.tasksEmpty')}</EmptyState> : open.map(row)}
      </Card>
    } aside={<>
      {done.length > 0 && <Card><Eyebrow mb="2">{t('routine.tasksDone')}</Eyebrow>{done.map(row)}</Card>}
    </>} />
      {sheet}
    </>
  )
}
