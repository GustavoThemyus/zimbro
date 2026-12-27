import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CaretDown, CaretUp, Plus, X } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, CheckBall, Input } from '../../components/ui'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api'
import { optimistic, tempId } from '../../lib/optimistic'
import type { GoalChange, LifeGoal, LifeGoalStep } from '../../lib/types'
import { goalPatch, tickStep, useGoalsRefresh } from './common'

const iconBtn = { type: 'button' as const, className: 'step-btn' }

/** One step row: an optional tick, its name, and up / down / remove. */
function Row({ title, done, first, last, onTick, onRename, onMove, onRemove }: {
  title: string; done?: boolean; first: boolean; last: boolean
  onTick?: () => void; onRename: (v: string) => void; onMove: (d: -1 | 1) => void; onRemove: () => void
}) {
  const { t } = useTranslation()
  const [v, setV] = useState(title)
  return (
    <styled.li display="flex" alignItems="center" gap="2" listStyle="none">
      {onTick && (
        <styled.button type="button" onClick={onTick} aria-label={t(done ? 'goals.undoStep' : 'goals.doneStep', { title })} aria-pressed={!!done}
          bg="transparent" borderWidth="0" p="0" minW="44px" minH="44px" display="grid" placeItems="center" cursor="pointer" _focusVisible={{ outline: '1px solid var(--focus)' }}>
          <CheckBall checked={!!done} size={24} />
        </styled.button>
      )}
      <Input value={v} maxLength={120} aria-label={t('goals.renameStep')} onChange={(e) => setV(e.target.value)}
        onBlur={() => { const n = v.trim(); if (n && n !== title) onRename(n); else setV(title) }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        style={done ? { textDecoration: 'line-through', color: 'var(--colors-muted)' } : undefined} />
      <button {...iconBtn} aria-label={t('goals.moveUp')} disabled={first} onClick={() => onMove(-1)}><CaretUp size={18} weight="light" aria-hidden /></button>
      <button {...iconBtn} aria-label={t('goals.moveDown')} disabled={last} onClick={() => onMove(1)}><CaretDown size={18} weight="light" aria-hidden /></button>
      <button {...iconBtn} aria-label={t('goals.removeStep')} onClick={onRemove}><X size={18} weight="light" aria-hidden /></button>
    </styled.li>
  )
}

function AddStep({ onAdd, disabled }: { onAdd: (title: string) => void; disabled?: boolean }) {
  const { t } = useTranslation()
  const [v, setV] = useState('')
  const add = () => { const n = v.trim(); if (!n) return; onAdd(n); setV('') }
  return (
    <styled.div display="flex" gap="2">
      <Input value={v} maxLength={120} placeholder={t('goals.stepPh')} aria-label={t('goals.stepPh')} onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
      <Button variant="outline" onClick={add} disabled={disabled || !v.trim()} icon={<Plus size={18} weight="bold" aria-hidden />} flexShrink="0">{t('goals.addStep')}</Button>
    </styled.div>
  )
}

const move = <T,>(list: T[], i: number, d: -1 | 1) => { const n = [...list]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n }

/** Steps of a goal being created: kept here until the goal is saved. */
export function DraftSteps({ steps, onChange }: { steps: string[]; onChange: (s: string[]) => void }) {
  return (
    <styled.div display="flex" flexDirection="column" gap="2">
      <styled.ul display="flex" flexDirection="column" gap="2" p="0" m="0">
        {steps.map((s, i) => (
          <Row key={`${i}-${s}`} title={s} first={i === 0} last={i === steps.length - 1}
            onRename={(v) => onChange(steps.map((x, j) => (j === i ? v : x)))} onMove={(d) => onChange(move(steps, i, d))} onRemove={() => onChange(steps.filter((_, j) => j !== i))} />
        ))}
      </styled.ul>
      <AddStep onAdd={(v) => onChange([...steps, v])} disabled={steps.length >= 30} />
    </styled.div>
  )
}

/** Steps of a saved goal: every change goes to the server at once, and ticks report their reward. */
export function LiveSteps({ goal, onChange }: { goal: LifeGoal; onChange: (c: GoalChange | null) => void }) {
  const refresh = useGoalsRefresh()
  const qc = useQueryClient()
  // each change shows at once; a failure puts the steps back and the app-wide notice says so
  const run = async (change: (st: LifeGoalStep[]) => LifeGoalStep[], f: () => Promise<GoalChange | LifeGoal>) => {
    const r = await optimistic(qc, [goalPatch(goal.id, (g) => ({ steps: change(g.steps) }))], f)
    if (r) { onChange('reward' in r ? r : null); await refresh() }
  }
  const s = goal.steps
  return (
    <styled.div display="flex" flexDirection="column" gap="2">
      <styled.ul display="flex" flexDirection="column" gap="2" p="0" m="0">
        {s.map((x, i) => (
          <Row key={x.id} title={x.title} done={!!x.doneOn} first={i === 0} last={i === s.length - 1}
            onTick={() => run((st) => tickStep(st, x.id, !x.doneOn), () => api<GoalChange>(`/api/goals/steps/${x.id}/check`, { method: 'POST', json: { done: !x.doneOn } }))}
            onRename={(v) => run((st) => st.map((y) => (y.id === x.id ? { ...y, title: v } : y)), () => api<LifeGoal>(`/api/goals/steps/${x.id}`, { method: 'PUT', json: { title: v } }))}
            onMove={(d) => run((st) => move(st, i, d), () => api<LifeGoal>(`/api/goals/${goal.id}/steps/order`, { method: 'PUT', json: { ids: move(s.map((y) => y.id), i, d) } }))}
            onRemove={() => run((st) => st.filter((y) => y.id !== x.id), () => api<GoalChange>(`/api/goals/steps/${x.id}`, { method: 'DELETE' }))} />
        ))}
      </styled.ul>
      <AddStep disabled={s.length >= 30} onAdd={(v) => run((st) => [...st, { id: tempId(), title: v, position: st.length, doneOn: null }], () => api<GoalChange>(`/api/goals/${goal.id}/steps`, { method: 'POST', json: { title: v } }))} />
    </styled.div>
  )
}
