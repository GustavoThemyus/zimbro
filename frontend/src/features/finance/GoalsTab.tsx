import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowCircleUp, Flag, PiggyBank, Plus, Trash, TrendUp } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { optimistic, patchById, without } from '../../lib/optimistic'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import { CURRENCIES, type FinGoal, type FinReward } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Badge, Button, ButtonRow, Card, DateField, EditButton, EmptyState, Field, IconRing, IconSelect, Input, Muted, ProgressBar, Sheet } from '../../components/ui'
import { parseMoney, useGoals, useRefresh } from './common'
import { CountMoney } from '../../lib/CountMoney'
import { GoalPictureField, GoalStrip, useGoalPictureUrl, type PictureDraft } from '../../components/goal-picture'
import { financePicture } from './goalPicture'
import { HabitPicker } from '../goals/HabitPicker'
import { HabitChips, OvershootLine, PaceLine } from '../goals/GoalBits'
import { financePace, formatDay, localToday } from '../goals/goalMath'
import { useQueryClient } from '@tanstack/react-query'

function GoalForm({ goal, primary, onDone }: { goal: FinGoal | null; primary: string; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [name, setName] = useState(goal?.name ?? '')
  const [currency, setCurrency] = useState(goal?.currency ?? primary)
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [picture, setPicture] = useState<PictureDraft>({ image: goal?.image ?? null, focus: goal?.imageFocus ?? 50, file: null, preview: null })
  const [linked, setLinked] = useState<string[]>(goal?.habits.map((h) => h.id) ?? [])
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    const tv = parseMoney(target)
    if (!name.trim()) return setError(t('finance.nameRequired'))
    if (tv === null || tv <= 0) return setError(t('finance.invalidAmount'))
    try {
      // the picture: a new photo goes up after the goal is saved; otherwise keep, pick or remove ("" removes)
      const image = picture.file ? undefined : picture.image ?? ''
      const body = { name: name.trim(), currency, target: tv, deadline: deadline || null, image, imageFocus: picture.focus }
      const saved = await api<FinGoal>(goal ? `/api/finance/goals/${goal.id}` : '/api/finance/goals', { method: goal ? 'PUT' : 'POST', json: body })
      if (picture.file) await api(`/api/finance/goals/${saved.id}/image`, { method: 'PUT', body: picture.file, headers: { 'Content-Type': picture.file.type } })
      if (linked.join() !== (goal?.habits.map((h) => h.id) ?? []).join()) await api(`/api/finance/goals/${saved.id}/habits`, { method: 'PUT', json: { ids: linked } })
      onDone(); void refresh(); void qc.invalidateQueries({ queryKey: ['goals'] })
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!goal || !(await confirm(t('finance.deleteConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(['fin'], goal.id)], () => api(`/api/finance/goals/${goal.id}`, { method: 'DELETE' }).then(() => true))) void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('finance.goalName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
      <Field group label={t('finance.currency')} hint={goal ? t('finance.currencyLocked') : undefined}>
        {goal ? <Input value={currency} readOnly /> : (
          <IconSelect label={t('finance.currency')} value={currency} onChange={setCurrency}
            options={CURRENCIES.map((c) => ({ value: c.code, label: c.code, icon: <CurrencyIcon code={c.code} size={24} /> }))} />
        )}
      </Field>
      <Field label={t('finance.target')}><Input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" /></Field>
      <Field label={t('finance.deadline')}><DateField value={deadline} onChange={setDeadline} /></Field>
      <Field group label={t('picture.label')}><GoalPictureField saved={goal && financePicture(goal)} value={picture} onChange={setPicture} /></Field>
      <HabitPicker value={linked} onChange={setLinked} />
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {goal && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

/** A goal's card: with a picture, the title sits over its vignette at the top; without one, the piggy-bank row. */
function GoalCard({ goal: g, onEdit, children }: { goal: FinGoal; onEdit: () => void; children: ReactNode }) {
  const { t, i18n } = useTranslation()
  const src = useGoalPictureUrl(financePicture(g))
  const title = (
    <styled.div display="flex" alignItems="center" gap="2" flex="1" minW="0">
      <styled.div flex="1" minW="0">
        <styled.p fontSize="15px" fontWeight={g.image ? '600' : undefined}>{g.name}</styled.p>
        {g.deadline && <Muted fontSize="12px">{t('goals.until', { date: formatDay(g.deadline, i18n.language) })}</Muted>}
      </styled.div>
      <EditButton label={t('finance.editGoalNamed', { name: g.name })} onClick={onEdit} />
    </styled.div>
  )
  const badge = g.completedOn && <Badge tone="positive" pill>{t('finance.reached')}</Badge>
  if (g.image) {
    return (
      <Card className="goal-card goal-card-pic">
        <GoalStrip src={src} focus={g.imageFocus} top={badge}>{title}</GoalStrip>
        <div className="goal-body">{children}</div>
      </Card>
    )
  }
  return (
    <Card className="goal-card">
      <styled.div display="flex" alignItems="center" gap="3">
        <IconRing icon={PiggyBank} size={40} />
        {title}
        {badge}
      </styled.div>
      <div className="goal-body">{children}</div>
    </Card>
  )
}

export function GoalsTab({ primary, onReward }: { primary: string; onReward: (r: FinReward, text?: string) => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useGoals()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [hidden] = useHideValues()
  const [editing, setEditing] = useState<FinGoal | 'new' | null>(null)
  const [saving, setSaving] = useState<FinGoal | null>(null)
  const [dir, setDir] = useState<'in' | 'out'>('in')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const loc = i18n.language

  const move = async () => {
    const v = parseMoney(amount)
    if (!saving || v === null || v <= 0) return setError(t('finance.invalidAmount'))
    if (dir === 'out' && v > saving.saved) return setError(t('finance.withdrawTooMuch'))
    // the bar moves and the sheet closes at once; the reward (and a reached goal) comes with the answer
    const id = saving.id, d = dir
    setSaving(null); setAmount(''); setError(null)
    const r = await optimistic(qc, [patchById<FinGoal>(['fin'], id, (g) => ({ saved: Math.max(0, g.saved + (d === 'in' ? v : -v)) }))],
      () => api<{ reward: FinReward; completed: boolean }>(`/api/finance/goals/${id}/${d === 'in' ? 'contribute' : 'withdraw'}`, { method: 'POST', json: { amount: v } }))
    if (r) { onReward(r.reward, r.completed ? t('finance.goalDone') : undefined); void refresh() }
  }
  const open = (g: FinGoal, d: 'in' | 'out') => { setSaving(g); setDir(d); setAmount(''); setError(null) }

  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.newGoal')}</Button>
      {(data ?? []).length === 0 && <EmptyState icon={Flag}>{t('finance.goalsEmpty')}</EmptyState>}
      <CardGrid>
        {(data ?? []).map((g) => (
          <GoalCard key={g.id} goal={g} onEdit={() => setEditing(g)}>
            <div className="goal-progress">
              <ProgressBar label={g.name} color="var(--goal)" value={Math.min(100, (g.saved / g.target) * 100)} over={g.target > 0 ? g.saved / g.target : undefined} />
              <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
                <Muted fontSize="13px">{hidden ? mask(true, null) : <><CountMoney value={g.saved} currency={g.currency} locale={loc} /> {t('finance.of')} <span className="money">{formatMoney(g.target, g.currency, loc)}</span></>}</Muted>
                {g.target > 0 && <Badge solid icon={<TrendUp size={16} weight="bold" aria-hidden />}>{t('goals.pctOfGoal', { pct: Math.floor((g.saved / g.target) * 100) })}</Badge>}
              </styled.div>
            </div>
            {!hidden && <PaceLine pace={financePace(g, localToday())} amount={(v, per) => t(`goals.pace.${per}`, { value: formatMoney(v, g.currency, loc) })} />}
            {g.saved >= g.target && <OvershootLine current={g.saved} target={g.target} deadline={g.deadline} tokens={g.bonusTokens} xp={g.bonusXp} today={localToday()} />}
            {g.habits.length > 0 && <HabitChips habits={g.habits} />}
            <styled.div display="flex" flexWrap="wrap" alignItems="center" gap="2" className="goal-actions">
              <Button size="sm" variant="outline" icon={<PiggyBank size={18} weight="light" aria-hidden />} onClick={() => open(g, 'in')}>{t('finance.contribute')}</Button>
              <Button size="sm" variant="outline" icon={<ArrowCircleUp size={18} weight="light" aria-hidden />} disabled={g.saved <= 0} onClick={() => open(g, 'out')}>{t('finance.withdraw')}</Button>
            </styled.div>
          </GoalCard>
        ))}
      </CardGrid>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('finance.newGoal') : t('finance.editGoal')}>
        {editing !== null && <GoalForm goal={editing === 'new' ? null : editing} primary={primary} onDone={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={saving !== null} onClose={() => setSaving(null)} title={saving ? `${dir === 'in' ? t('finance.contribute') : t('finance.withdraw')}: ${saving.name}` : ''}>
        <styled.div display="flex" flexDirection="column" gap="4">
          {saving && <Muted fontSize="13px">{t('finance.savedNow', { amount: formatMoney(saving.saved, saving.currency, loc) })}</Muted>}
          <Field label={`${dir === 'in' ? t('finance.contributeAmount') : t('finance.withdrawAmount')} (${saving?.currency ?? ''})`}
            hint={dir === 'out' && saving?.completedOn ? t('finance.withdrawReopens') : undefined}>
            <Input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </Field>
          {dir === 'out' && saving && saving.saved > 0 && <Button variant="ghost" size="sm" alignSelf="flex-start" onClick={() => setAmount(String(saving.saved).replace('.', ','))}>{t('finance.withdrawAll')}</Button>}
          {error && <Muted role="alert" color="negative">{error}</Muted>}
          <Button variant="solid" onClick={move}>{dir === 'in' ? t('finance.contribute') : t('finance.withdraw')}</Button>
        </styled.div>
      </Sheet>
    </styled.div>
  )
}
