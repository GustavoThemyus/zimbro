import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flag, PiggyBank, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import { CURRENCIES, type FinGoal, type FinReward } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Badge, Button, ButtonRow, Card, Field, IconRing, IconSelect, Input, Muted, ProgressBar, Sheet, EmptyState } from '../../components/ui'
import { parseMoney, useGoals, useRefresh } from './common'

function GoalForm({ goal, primary, onDone }: { goal: FinGoal | null; primary: string; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const [name, setName] = useState(goal?.name ?? '')
  const [currency, setCurrency] = useState(goal?.currency ?? primary)
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    const tv = parseMoney(target)
    if (!name.trim()) return setError(t('finance.nameRequired'))
    if (tv === null || tv <= 0) return setError(t('finance.invalidAmount'))
    try {
      const body = { name: name.trim(), currency, target: tv, deadline: deadline || null }
      await api(goal ? `/api/finance/goals/${goal.id}` : '/api/finance/goals', { method: goal ? 'PUT' : 'POST', json: body })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!goal || !(await confirm(t('finance.deleteConfirm')))) return
    await api(`/api/finance/goals/${goal.id}`, { method: 'DELETE' }); onDone(); void refresh()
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
      <Field label={t('finance.deadline')}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {goal && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function GoalsTab({ primary, onReward }: { primary: string; onReward: (r: FinReward, text?: string) => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useGoals()
  const refresh = useRefresh()
  const [hidden] = useHideValues()
  const [editing, setEditing] = useState<FinGoal | 'new' | null>(null)
  const [saving, setSaving] = useState<FinGoal | null>(null)
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const loc = i18n.language

  const contribute = async () => {
    const v = parseMoney(amount)
    if (!saving || v === null || v <= 0) return setError(t('finance.invalidAmount'))
    try {
      const r = await api<{ reward: FinReward; completed: boolean }>(`/api/finance/goals/${saving.id}/contribute`, { method: 'POST', json: { amount: v } })
      await refresh(); onReward(r.reward, r.completed ? t('finance.goalDone') : undefined); setSaving(null); setAmount(''); setError(null)
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      {(data ?? []).length === 0 && <EmptyState icon={Flag}>{t('finance.goalsEmpty')}</EmptyState>}
      <CardGrid>
        {(data ?? []).map((g) => (
          <Card key={g.id}>
            <styled.div display="flex" alignItems="center" gap="3" mb="3">
              <IconRing icon={PiggyBank} size={40} />
              <styled.button type="button" onClick={() => setEditing(g)} bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" p="0">
                <styled.p fontSize="15px">{g.name}</styled.p>
                <Muted fontSize="12px">{g.deadline ?? ''}</Muted>
              </styled.button>
              {g.completedOn && <Badge tone="positive">{t('finance.reached')}</Badge>}
            </styled.div>
            <ProgressBar label={g.name} value={Math.min(100, (g.saved / g.target) * 100)} />
            <styled.div mt="2" display="flex" justifyContent="space-between" alignItems="center" gap="3">
              <Muted fontSize="13px">{mask(hidden, `${formatMoney(g.saved, g.currency, loc)} ${t('finance.of')} ${formatMoney(g.target, g.currency, loc)}`)}</Muted>
              <Button size="sm" variant="outline" icon={<PiggyBank size={20} weight="light" aria-hidden />} onClick={() => { setSaving(g); setAmount(''); setError(null) }}>{t('finance.contribute')}</Button>
            </styled.div>
          </Card>
        ))}
      </CardGrid>
      <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.newGoal')}</Button>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('finance.newGoal') : t('finance.editGoal')}>
        {editing !== null && <GoalForm goal={editing === 'new' ? null : editing} primary={primary} onDone={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={saving !== null} onClose={() => setSaving(null)} title={saving?.name ?? ''}>
        <styled.div display="flex" flexDirection="column" gap="4">
          <Field label={`${t('finance.contributeAmount')} (${saving?.currency ?? ''})`}><Input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
          {error && <Muted role="alert" color="negative">{error}</Muted>}
          <Button variant="solid" onClick={contribute}>{t('finance.contribute')}</Button>
        </styled.div>
      </Sheet>
    </styled.div>
  )
}
