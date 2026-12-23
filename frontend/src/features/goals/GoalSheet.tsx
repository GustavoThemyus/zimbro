import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, ButtonRow, Chip, ChoiceGroup, Field, IconRing, Input, Muted } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { GoalPictureField, type PictureDraft } from '../../components/goal-picture'
import { ApiError, api } from '../../lib/api'
import type { GoalArea, GoalChange, GoalMode, LifeGoal } from '../../lib/types'
import { habitIcon } from '../routine/common'
import { lifePicture, useGoalsRefresh, useHabitList } from './common'
import { formatNumber } from './goalMath'
import { DraftSteps, LiveSteps } from './StepsEditor'

const num = (s: string) => { const v = Number(s.replace(/\s/g, '').replace(',', '.')); return s.trim() && Number.isFinite(v) ? v : null }

/**
 * Create or edit a personal or professional goal. Creating collects the first steps here; editing changes steps
 * (and the number) at once, while name, area, deadline, picture and habits wait for "Salvar".
 */
export function GoalSheet({ goal, onDone, onChange }: { goal: LifeGoal | null; onDone: () => void; onChange: (c: GoalChange | null) => void }) {
  const { t, i18n } = useTranslation()
  const confirm = useConfirm()
  const refresh = useGoalsRefresh()
  const habits = useHabitList()
  const [area, setArea] = useState<GoalArea>(goal?.area ?? 'PERSONAL')
  const [mode, setMode] = useState<GoalMode>(goal?.mode ?? 'STEPS')
  const [name, setName] = useState(goal?.name ?? '')
  const [why, setWhy] = useState(goal?.why ?? '')
  const [target, setTarget] = useState(goal?.target != null ? String(goal.target) : '')
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [steps, setSteps] = useState<string[]>([])
  const [current, setCurrent] = useState(goal ? String(goal.current) : '')
  const [linked, setLinked] = useState<string[]>(goal?.habits.map((h) => h.id) ?? [])
  const [picture, setPicture] = useState<PictureDraft>({ image: goal?.image ?? null, focus: goal?.imageFocus ?? 50, file: null, preview: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fail = (e: unknown) => setError(e instanceof ApiError ? e.message : t('auth.errors.network'))

  const save = async () => {
    if (!name.trim()) return setError(t('goals.nameRequired'))
    const tv = num(target)
    if (mode === 'NUMBER' && (tv === null || tv <= 0)) return setError(t('goals.targetInvalid'))
    setBusy(true); setError(null)
    try {
      // the picture: a new photo goes up after the goal is saved; otherwise keep, pick or remove ("" removes)
      const image = picture.file ? undefined : picture.image ?? ''
      const body = { area, name: name.trim(), why: why.trim() || null, mode, target: mode === 'NUMBER' ? tv : null, unit: unit.trim() || null,
        deadline: deadline || null, image, imageFocus: picture.focus, steps: goal ? undefined : steps }
      let id = goal?.id
      if (goal) onChange(await api<GoalChange>(`/api/goals/${goal.id}`, { method: 'PUT', json: body }))
      else id = (await api<LifeGoal>('/api/goals', { method: 'POST', json: body })).id
      if (picture.file) await api(`/api/goals/${id}/image`, { method: 'PUT', body: picture.file, headers: { 'Content-Type': picture.file.type } })
      const before = goal?.habits.map((h) => h.id) ?? []
      if (linked.join() !== before.join()) await api(`/api/goals/${id}/habits`, { method: 'PUT', json: { ids: linked } })
      await refresh(); onDone()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const updateNumber = async () => {
    const v = num(current)
    if (!goal || v === null || v < 0) return setError(t('goals.targetInvalid'))
    try { onChange(await api<GoalChange>(`/api/goals/${goal.id}/progress`, { method: 'PUT', json: { current: v } })); await refresh() } catch (e) { fail(e) }
  }

  const remove = async () => {
    if (!goal || !(await confirm(t('goals.deleteConfirm')))) return
    try { await api(`/api/goals/${goal.id}`, { method: 'DELETE' }); await refresh(); onDone() } catch (e) { fail(e) }
  }

  const toggleHabit = (id: string) => setLinked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 5 ? l : [...l, id]))
  const activeHabits = (habits.data ?? []).filter((h) => !h.archived)

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('goals.name')}><Input value={name} maxLength={80} placeholder={t('goals.namePh')} onChange={(e) => setName(e.target.value)} /></Field>
      <Field group label={t('goals.area.label')}>
        <ChoiceGroup<GoalArea> label={t('goals.area.label')} value={area} onChange={setArea}
          options={[{ value: 'PERSONAL', label: t('goals.area.PERSONAL') }, { value: 'PROFESSIONAL', label: t('goals.area.PROFESSIONAL') }]} />
      </Field>
      <Field group label={t('picture.label')}><GoalPictureField saved={goal && lifePicture(goal)} value={picture} onChange={setPicture} /></Field>
      <Field group label={t('goals.mode.label')} hint={goal ? t('goals.mode.locked') : t(`goals.mode.help.${mode}`)}>
        {goal ? <Input value={t(`goals.mode.${mode}`)} readOnly /> : (
          <ChoiceGroup<GoalMode> label={t('goals.mode.label')} value={mode} onChange={setMode}
            options={[{ value: 'STEPS', label: t('goals.mode.STEPS') }, { value: 'NUMBER', label: t('goals.mode.NUMBER') }]} />
        )}
      </Field>
      {mode === 'STEPS' && (
        <Field group label={t('goals.steps')}>
          {goal ? <LiveSteps goal={goal} onChange={onChange} /> : <DraftSteps steps={steps} onChange={setSteps} />}
        </Field>
      )}
      {mode === 'NUMBER' && (
        <>
          <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="3">
            <Field label={t('goals.target')}><Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="24" /></Field>
            <Field label={t('goals.unit')}><Input value={unit} maxLength={20} placeholder={t('goals.unitPh')} onChange={(e) => setUnit(e.target.value)} /></Field>
          </styled.div>
          {goal && (
            <Field group label={t('goals.current')} hint={t('goals.ofNumber', { current: formatNumber(goal.current, i18n.language), target: formatNumber(goal.target ?? 0, i18n.language) })}>
              <styled.div display="flex" gap="2">
                <Input inputMode="decimal" value={current} aria-label={t('goals.current')} onChange={(e) => setCurrent(e.target.value)} />
                <Button variant="outline" onClick={updateNumber} flexShrink="0">{t('goals.update')}</Button>
              </styled.div>
            </Field>
          )}
        </>
      )}
      <Field label={t('goals.why')}><Input value={why} maxLength={280} placeholder={t('goals.whyPh')} onChange={(e) => setWhy(e.target.value)} /></Field>
      <Field label={t('goals.deadline')}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
      <Field group label={t('goals.habits')} hint={activeHabits.length ? t('goals.habitsHint') : undefined}>
        {activeHabits.length === 0 ? <Muted fontSize="13px">{t('goals.noHabits')}</Muted> : (
          <styled.div display="flex" flexWrap="wrap" gap="2">
            {activeHabits.map((h) => (
              <Chip key={h.id} mark="check" active={linked.includes(h.id)} onClick={() => toggleHabit(h.id)}>
                <IconRing icon={habitIcon(h.icon)} size={24} color={h.color} />{h.name}
              </Chip>
            ))}
          </styled.div>
        )}
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{goal ? t('goals.save') : t('goals.create')}</Button>
        {goal && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('goals.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}
