import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, CalendarCheck, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { FinAccount, PayCadence, PayDay, PayPlan } from '../../lib/types'
import { Button, ButtonRow, Card, EmptyState, Eyebrow, Field, Input, Muted, NativeSelect, Sheet } from '../../components/ui'
import { parseMoney, shortDay, todayIso, useAccounts, usePayPlans } from './common'
import { lastPayDay, visibleDays } from './payDays'

const CADENCES: PayCadence[] = ['MONTHLY', 'SEMIMONTHLY', 'WEEKLY', 'BIWEEKLY']

function PlanForm({ plan, accounts, onDone }: { plan: PayPlan | null; accounts: FinAccount[]; onDone: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const salary = accounts.find((a) => !a.archived && a.kind === 'SALARY')?.id
  const [name, setName] = useState(plan?.name ?? t('finance.pay.defaultName'))
  const [amount, setAmount] = useState(plan?.amount ? String(plan.amount).replace('.', ',') : '')
  const [account, setAccount] = useState(plan?.accountId ?? salary ?? '')
  const [cadence, setCadence] = useState<PayCadence>(plan?.cadence ?? 'MONTHLY')
  const [day1, setDay1] = useState(String(plan?.days[0] ?? 5))
  const [day2, setDay2] = useState(String(plan?.days[1] ?? 20))
  const [start, setStart] = useState(plan?.startOn ?? todayIso())
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const weekly = cadence === 'WEEKLY' || cadence === 'BIWEEKLY'
  const save = async () => {
    const v = amount.trim() ? parseMoney(amount) : null
    if (amount.trim() && (v === null || v <= 0)) return setError(t('finance.invalidAmount'))
    const d1 = Number(day1), d2 = Number(day2)
    const days = cadence === 'MONTHLY' ? [d1] : cadence === 'SEMIMONTHLY' ? [d1, d2] : []
    if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 31)) return setError(t('finance.cards.dayRange'))
    if (cadence === 'SEMIMONTHLY' && d1 === d2) return setError(t('finance.pay.twoDays'))
    setBusy(true); setError(null)
    // a new monthly plan starts at its latest pay day up to today, so that one shows (to be marked) and nothing older looks late
    const startOn = weekly ? start : plan && plan.cadence === cadence ? plan.startOn : lastPayDay(days, todayIso())
    try {
      await api(plan ? `/api/finance/pay-plans/${plan.id}` : '/api/finance/pay-plans', { method: plan ? 'PUT' : 'POST', json: { name: name.trim(), amount: v, accountId: account || null, cadence, days, startOn, active: true } })
      onDone(); void qc.invalidateQueries({ queryKey: ['fin', 'pay'] })
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!plan || !(await confirm({ message: t('finance.pay.deleteConfirm'), danger: true }))) return
    onDone()
    await api(`/api/finance/pay-plans/${plan.id}`, { method: 'DELETE' }); void qc.invalidateQueries({ queryKey: ['fin', 'pay'] })
  }
  const dayInput = (v: string, set: (x: string) => void, label: string) => (
    <Field label={label}><Input inputMode="numeric" value={v} onChange={(e) => set(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="5" /></Field>
  )
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('finance.pay.name')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
      <Field group label={t('finance.pay.cadence')}>
        <styled.div role="radiogroup" aria-label={t('finance.pay.cadence')} display="grid" gridTemplateColumns="1fr 1fr" gap="2">
          {CADENCES.map((c) => (
            <styled.button key={c} type="button" role="radio" aria-checked={cadence === c} onClick={() => setCadence(c)} className="bank-tile"
              textAlign="left" p="3" borderRadius="control" bg="surface.panel" borderWidth="0" cursor="pointer" color="inherit">
              <styled.span display="block" fontSize="14px" fontWeight="600">{t(`finance.pay.cadences.${c}`)}</styled.span>
              <styled.span display="block" fontSize="12px" color="muted">{t(`finance.pay.cadenceHints.${c}`)}</styled.span>
            </styled.button>
          ))}
        </styled.div>
      </Field>
      {cadence === 'MONTHLY' && dayInput(day1, setDay1, t('finance.pay.day'))}
      {cadence === 'SEMIMONTHLY' && (
        <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="3">{dayInput(day1, setDay1, t('finance.pay.firstDay'))}{dayInput(day2, setDay2, t('finance.pay.secondDay'))}</styled.div>
      )}
      {weekly && <Field label={t('finance.pay.firstPay')} hint={t('finance.pay.firstPayHint')}><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>}
      <Field label={t('finance.pay.amount')}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t('finance.optional')} /></Field>
      <Field label={t('finance.receiveIn')}>
        <NativeSelect value={account} onChange={(e) => setAccount((e.target as HTMLSelectElement).value)}>
          <option value="">{t('finance.pay.anyAccount')}</option>
          {accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </NativeSelect>
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {plan && <Button variant="quiet" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

/** The "Pay days" card on the Month tab: each plan's coming and late pay days; tapping one marks it received (or undoes it). */
export function PaySection() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const [hidden] = useHideValues()
  const plans = usePayPlans()
  const accounts = useAccounts().data ?? []
  const [editing, setEditing] = useState<PayPlan | 'new' | null>(null)
  const today = todayIso()
  const lng = i18n.language
  const toggle = async (p: PayPlan, d: PayDay) => {
    // instant: the chip flips now, the server's answer replaces the plan
    qc.setQueryData<PayPlan[]>(['fin', 'pay'], (o) => o?.map((x) => x.id !== p.id ? x : { ...x, payDays: x.payDays.map((y) => y.dueOn !== d.dueOn ? y : { ...y, received: !d.received, late: d.received && d.dueOn < today, txId: null }) }))
    try {
      await api(`/api/finance/pay-plans/${p.id}/receive${d.received ? `?dueOn=${d.dueOn}` : ''}`, d.received ? { method: 'DELETE' } : { method: 'POST', json: { dueOn: d.dueOn } })
    } finally { void qc.invalidateQueries({ queryKey: ['fin', 'pay'] }) }
  }
  const describe = (p: PayPlan) => p.cadence === 'MONTHLY' ? t('finance.pay.everyMonth', { day: p.days[0] })
    : p.cadence === 'SEMIMONTHLY' ? t('finance.pay.twiceMonth', { a: p.days[0], b: p.days[1] }) : t(`finance.pay.cadences.${p.cadence}`)
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="2">
        <Eyebrow>{t('finance.pay.title')}</Eyebrow>
        <Button size="sm" variant="outline" icon={<Plus size={20} weight="light" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.pay.add')}</Button>
      </styled.div>
      <Muted mb="4" fontSize="13px">{t('finance.pay.help')}</Muted>
      {plans.data && plans.data.length === 0 && <EmptyState icon={CalendarCheck}>{t('finance.pay.empty')}</EmptyState>}
      <styled.div display="flex" flexDirection="column" gap="5">
        {(plans.data ?? []).map((p) => (
          <div key={p.id}>
            <styled.div display="flex" alignItems="center" gap="3" mb="2">
              <styled.div flex="1" minW="0">
                <styled.p fontSize="sm" fontWeight="600" truncate>{p.name}</styled.p>
                <Muted fontSize="12px">{describe(p)}{p.amount && p.currency ? ` · ${mask(hidden, formatMoney(p.amount, p.currency, lng))}` : ''}</Muted>
              </styled.div>
              <styled.button type="button" aria-label={t('finance.pay.edit', { name: p.name })} onClick={() => setEditing(p)} bg="transparent" borderWidth="0" cursor="pointer" color="muted" w="40px" h="40px" display="grid" placeItems="center">
                <PencilSimple size={18} weight="light" aria-hidden />
              </styled.button>
            </styled.div>
            <styled.div display="flex" flexWrap="wrap" gap="2">
              {visibleDays(p.payDays, today).map((d) => {
                const state = d.received ? 'received' : d.late ? 'late' : 'expected'
                return (
                  <styled.button key={d.dueOn} type="button" className="pay-day" data-state={state} aria-pressed={d.received} onClick={() => void toggle(p, d)}
                    aria-label={`${shortDay(d.dueOn, lng)}: ${t(`finance.pay.state.${state}`)}`} title={d.received ? t('finance.pay.undo') : t('finance.pay.mark')}>
                    {d.received && <Check size={14} weight="bold" aria-hidden />}
                    <span>{shortDay(d.dueOn, lng)}</span>
                    <styled.span fontSize="11px" opacity={0.8}>{t(`finance.pay.state.${state}`)}</styled.span>
                  </styled.button>
                )
              })}
            </styled.div>
          </div>
        ))}
      </styled.div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('finance.pay.add') : t('finance.pay.title')}>
        {editing !== null && <PlanForm key={editing === 'new' ? 'new' : editing.id} plan={editing === 'new' ? null : editing} accounts={accounts} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  )
}
