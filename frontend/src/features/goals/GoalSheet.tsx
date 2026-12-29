import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, ButtonRow, Chip, Field, Input, Muted, NativeSelect, Toggle } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { GoalPictureField, type PictureDraft } from '../../components/goal-picture'
import { ApiError, api } from '../../lib/api'
import { optimistic, without } from '../../lib/optimistic'
import { CURRENCIES, type GoalArea, type GoalChange, type GoalParts, type LifeGoal } from '../../lib/types'
import { formatMoney } from '../../lib/money'
import { useAccounts } from '../finance/common'
import { lifePicture, useGoalsRefresh } from './common'
import { GOAL_AREAS, formatNumber } from './goalMath'
import { DraftSteps, LiveSteps } from './StepsEditor'
import { HabitPicker } from './HabitPicker'

const num = (s: string) => { const v = Number(s.replace(/\s/g, '').replace(',', '.')); return s.trim() && Number.isFinite(v) ? v : null }

/** A titled group of the form; the title is plain text, the fields follow. */
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <styled.section display="flex" flexDirection="column" gap="4" aria-label={title}>
      <styled.h3 fontSize="15px" fontWeight="600">{title}</styled.h3>
      {children}
    </styled.section>
  )
}

/**
 * Create or edit a goal in three short blocks: what it is (name, why, areas), how to track it (steps, a number and money,
 * any mix) and extras (deadline, picture, habits). Editing changes steps and the number at once; the rest waits for "Salvar".
 */
export function GoalSheet({ goal, onDone, onChange }: { goal: LifeGoal | null; onDone: () => void; onChange: (c: GoalChange | null) => void }) {
  const { t, i18n } = useTranslation()
  const confirm = useConfirm()
  const refresh = useGoalsRefresh()
  const qc = useQueryClient()
  const accounts = useAccounts().data ?? []
  const lng = i18n.language
  const [areas, setAreas] = useState<GoalArea[]>(goal?.areas ?? ['PERSONAL'])
  const [parts, setParts] = useState<GoalParts>(goal?.parts ?? { steps: true, number: false, money: false })
  const [name, setName] = useState(goal?.name ?? '')
  const [why, setWhy] = useState(goal?.why ?? '')
  const [target, setTarget] = useState(goal?.target != null ? String(goal.target) : '')
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [moneyTarget, setMoneyTarget] = useState(goal?.money ? String(goal.money.target).replace('.', ',') : '')
  const [currency, setCurrency] = useState(goal?.money?.currency ?? accounts.find((a) => !a.archived)?.currency ?? 'BRL')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [steps, setSteps] = useState<string[]>([])
  const [current, setCurrent] = useState(goal ? String(goal.current) : '')
  const [linked, setLinked] = useState<string[]>(goal?.habits.map((h) => h.id) ?? [])
  const [picture, setPicture] = useState<PictureDraft>({ image: goal?.image ?? null, focus: goal?.imageFocus ?? 50, file: null, preview: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fail = (e: unknown) => setError(e instanceof ApiError ? e.message : t('auth.errors.network'))
  const toggleArea = (a: GoalArea) => setAreas((v) => v.includes(a) ? (v.length > 1 ? v.filter((x) => x !== a) : v) : v.length >= 4 ? v : [...v, a])
  const setPart = (k: keyof GoalParts, on: boolean) => setParts((p) => ({ ...p, [k]: on }))

  const save = async () => {
    if (!name.trim()) return setError(t('goals.nameRequired'))
    if (!parts.steps && !parts.number && !parts.money) return setError(t('goals.parts.none'))
    const tv = num(target), mv = num(moneyTarget)
    if (parts.number && (tv === null || tv <= 0)) return setError(t('goals.targetInvalid'))
    if (parts.money && (mv === null || mv <= 0)) return setError(t('goals.money.invalid'))
    setBusy(true); setError(null)
    try {
      // the picture: a new photo goes up after the goal is saved; otherwise keep, pick or remove ("" removes)
      const image = picture.file ? undefined : picture.image ?? ''
      const body = { areas, name: name.trim(), why: why.trim() || null, parts, target: parts.number ? tv : null, unit: unit.trim() || null,
        money: parts.money ? { currency, target: mv } : null, deadline: deadline || null, image, imageFocus: picture.focus, steps: goal ? undefined : parts.steps ? steps : [] }
      let id = goal?.id
      if (goal) onChange(await api<GoalChange>(`/api/goals/${goal.id}`, { method: 'PUT', json: body }))
      else id = (await api<LifeGoal>('/api/goals', { method: 'POST', json: body })).id
      if (picture.file) await api(`/api/goals/${id}/image`, { method: 'PUT', body: picture.file, headers: { 'Content-Type': picture.file.type } })
      const before = goal?.habits.map((h) => h.id) ?? []
      if (linked.join() !== before.join()) await api(`/api/goals/${id}/habits`, { method: 'PUT', json: { ids: linked } })
      void qc.invalidateQueries({ queryKey: ['fin'] })
      await refresh(); onDone()
    } catch (e) { fail(e) } finally { setBusy(false) }
  }

  const updateNumber = async () => {
    const v = num(current)
    if (!goal || v === null || v < 0) return setError(t('goals.targetInvalid'))
    try { onChange(await api<GoalChange>(`/api/goals/${goal.id}/progress`, { method: 'PUT', json: { current: v } })); await refresh() } catch (e) { fail(e) }
  }

  const remove = async () => {
    if (!goal || !(await confirm(goal.money ? t('goals.deleteConfirmMoney') : t('goals.deleteConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(['goals'], goal.id)], () => api(`/api/goals/${goal.id}`, { method: 'DELETE' }).then(() => true))) {
      void refresh(); void qc.invalidateQueries({ queryKey: ['fin'] })
    }
  }
  const linkedMoney = goal?.parts.money ? goal.money : null

  return (
    <styled.div display="flex" flexDirection="column" gap="6">
      <Block title={t('goals.blocks.what')}>
        <Field label={t('goals.name')}><Input value={name} maxLength={80} placeholder={t('goals.namePh')} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t('goals.why')}><Input value={why} maxLength={280} placeholder={t('goals.whyPh')} onChange={(e) => setWhy(e.target.value)} /></Field>
        <Field group label={t('goals.area.label')} hint={t('goals.area.hint')}>
          <styled.div display="flex" flexWrap="wrap" gap="2" role="group" aria-label={t('goals.area.label')}>
            {GOAL_AREAS.map((a) => <Chip key={a} ball aria-pressed={areas.includes(a)} active={areas.includes(a)} onClick={() => toggleArea(a)}>{t(`goals.area.${a}`)}</Chip>)}
          </styled.div>
        </Field>
      </Block>

      <Block title={t('goals.blocks.track')}>
        <Muted fontSize="13px" mt="-2">{t('goals.parts.help')}</Muted>
        <Toggle checked={parts.steps} onChange={(v) => setPart('steps', v)} label={t('goals.parts.steps')} />
        {parts.steps && (goal?.parts.steps ? <LiveSteps goal={goal} onChange={onChange} /> : <DraftSteps steps={steps} onChange={setSteps} />)}
        <Toggle checked={parts.number} onChange={(v) => setPart('number', v)} label={t('goals.parts.number')} />
        {parts.number && (
          <>
            <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="3">
              <Field label={t('goals.target')}><Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="24" /></Field>
              <Field label={t('goals.unit')}><Input value={unit} maxLength={20} placeholder={t('goals.unitPh')} onChange={(e) => setUnit(e.target.value)} /></Field>
            </styled.div>
            {goal?.parts.number && (
              <Field group label={t('goals.current')} hint={t('goals.ofNumber', { current: formatNumber(goal.current, lng), target: formatNumber(goal.target ?? 0, lng) })}>
                <styled.div display="flex" gap="2">
                  <Input inputMode="decimal" value={current} aria-label={t('goals.current')} onChange={(e) => setCurrent(e.target.value)} />
                  <Button variant="outline" onClick={updateNumber} flexShrink="0">{t('goals.update')}</Button>
                </styled.div>
              </Field>
            )}
          </>
        )}
        <Toggle checked={parts.money} onChange={(v) => setPart('money', v)} label={t('goals.parts.money')} />
        {parts.money && (
          <>
            <styled.div display="grid" gridTemplateColumns="1fr 110px" gap="3">
              <Field label={t('goals.money.target')}><Input inputMode="decimal" value={moneyTarget} onChange={(e) => setMoneyTarget(e.target.value)} placeholder="15.000" /></Field>
              <Field label={t('finance.currency')}>
                {linkedMoney ? <Input value={linkedMoney.currency} readOnly /> : (
                  <NativeSelect value={currency} onChange={(e) => setCurrency((e.target as HTMLSelectElement).value)}>
                    {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
                  </NativeSelect>
                )}
              </Field>
            </styled.div>
            <Muted fontSize="12px">{linkedMoney ? t('goals.money.saved', { saved: formatMoney(linkedMoney.saved, linkedMoney.currency, lng) }) : t('goals.money.help')}</Muted>
          </>
        )}
        {goal?.parts.money && !parts.money && <Muted fontSize="12px">{t('goals.money.offHint')}</Muted>}
      </Block>

      <Block title={t('goals.blocks.extras')}>
        <Field label={t('goals.deadline')}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        <Field group label={t('picture.label')}><GoalPictureField saved={goal && lifePicture(goal)} value={picture} onChange={setPicture} /></Field>
        <HabitPicker value={linked} onChange={setLinked} />
      </Block>

      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{goal ? t('goals.save') : t('goals.create')}</Button>
        {goal && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('goals.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}
