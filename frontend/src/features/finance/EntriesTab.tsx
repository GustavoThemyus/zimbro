import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { optimistic, tempId } from '../../lib/optimistic'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, CaretLeft, CaretRight, Plus, Receipt, Repeat, Trash, UploadSimple } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { SoonBadge } from '../../components/SoonBadge'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { AiExpenseDraft, EntryKind, RecurrenceFrequency, FinAccount, FinCard, FinCategory, FinImportRow, FinPeriod, FinReward, FinTx } from '../../lib/types'
import { Button, ButtonRow, Card, Chip, DateField, EmptyState, Field, Input, Muted, NativeSelect, Segmented, Sheet, Toggle } from '../../components/ui'
import { RIDES, isTransport } from './subscriptions'
import { openDaysNear } from './payDays'
import { AccountForm } from './AccountsTab'
import { ExpenseText } from '../ai/ExpenseText'
import { TxDetail, TxRow } from './TxBits'
import { parseMoney, shortDay, periodLabel, shiftMonth, todayIso, useAccounts, useCards, useCategories, usePayPlans, usePeriod, useRecurrences, useRefresh, useSummary, useTransactions } from './common'

/** Is an entry shown in a month's list? Its picked month if it has one, else its date within the month's period (cached), else its calendar month. */
function inMonth(qc: ReturnType<typeof useQueryClient>, month: string, date: string, override: string | null) {
  if (override) return override === month
  const p = qc.getQueryData<FinPeriod>(['fin', 'month', month])
  return p ? date >= p.start && date <= p.end : date.startsWith(month)
}

function TxForm({ tx, draft, accounts, cards, categories, onDone, onReward }: { tx: FinTx | null; draft?: AiExpenseDraft | null; accounts: FinAccount[]; cards: FinCard[]; categories: FinCategory[]; onDone: () => void; onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const group = tx?.installmentGroup ?? null
  const [kind, setKind] = useState<EntryKind>(tx && tx.kind !== 'TRANSFER' ? tx.kind : draft?.kind ?? 'EXPENSE')
  // income lands in the salary account when there is one; spending starts from the first other account
  const salary = accounts.find((a) => !a.archived && a.kind === 'SALARY')?.id
  const firstAccount = accounts.find((a) => !a.archived && a.kind !== 'SALARY')?.id ?? accounts.find((a) => !a.archived)?.id ?? ''
  const defaultFor = (k: EntryKind) => `a:${k === 'INCOME' && salary ? salary : firstAccount}`
  const [payWith, setPayWith] = useState(tx?.cardId ? `c:${tx.cardId}` : tx?.accountId || draft?.accountId ? `a:${tx?.accountId ?? draft?.accountId}` : defaultFor(draft?.kind ?? 'EXPENSE'))
  const [payTouched, setPayTouched] = useState(!!tx || !!draft?.accountId)
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? draft?.categoryId ?? '')
  const [amount, setAmount] = useState(tx ? String(group ? groupTotal(qc, tx) : tx.amount).replace('.', ',') : draft ? String(draft.amount).replace('.', ',') : '')
  const [date, setDate] = useState(tx?.purchasedOn ?? tx?.date ?? draft?.date ?? todayIso())
  const [note, setNote] = useState(tx?.note ?? draft?.note ?? '')
  const [times, setTimes] = useState(tx?.installmentCount ?? 1)
  const [whole, setWhole] = useState(true)
  const [override, setOverride] = useState(tx?.monthOverride ?? '')
  const [ride, setRide] = useState<FinTx['ride']>(tx?.ride ?? null)
  const [repeat, setRepeat] = useState(false)
  const [subscription, setSubscription] = useState(false)
  const [payLink, setPayLink] = useState('')
  const payPlans = usePayPlans()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cats = categories.filter((c) => c.kind === kind)
  const card = payWith.startsWith('c:') ? cards.find((c) => c.id === payWith.slice(2)) : undefined
  const acc = card ? accounts.find((a) => a.id === card.accountId) : accounts.find((a) => a.id === payWith.slice(2))
  const currency = card?.currency ?? acc?.currency ?? tx?.currency ?? ''
  const credit = card?.kind === 'CREDIT' && kind === 'EXPENSE'
  const onlyThis = !!group && !whole
  const v = parseMoney(amount)
  const lng = i18n.language
  const showRide = kind === 'EXPENSE' && (isTransport(cats.find((c) => c.id === categoryId)) || !!tx?.ride)
  const canRepeat = !tx && !(credit && times > 1)

  const save = async () => {
    if (v === null || v <= 0) return setError(t('finance.invalidAmount'))
    if (repeat && subscription && !note.trim()) return setError(t('finance.subs.nameInNote'))
    setBusy(true); setError(null)
    // instant: the sheet closes and the entry shows in the list at once; balances catch up when the server answers
    const body = {
      accountId: card ? null : payWith.slice(2), cardId: card?.id ?? null, categoryId: categoryId && cats.some((c) => c.id === categoryId) ? categoryId : null, kind, amount: v,
      date: onlyThis ? tx!.date : date, note, installments: credit && !onlyThis ? times : 1, monthOverride: override || null, wholeGroup: group ? whole : null,
      ...(payLink && kind === 'INCOME' && !tx ? { payPlanId: payLink.split('|')[0], payDueOn: payLink.split('|')[1] } : {}),
      ride: kind === 'EXPENSE' && showRide ? ride : null, repeat: !tx && canRepeat && repeat, subscription: !tx && canRepeat && repeat && subscription,
    }
    const shownAmount = credit && times > 1 && !onlyThis ? Math.round((v / times) * 100) / 100 : v
    const row: FinTx = {
      ...(tx ?? {}), id: tx?.id ?? tempId(), accountId: card?.accountId ?? payWith.slice(2), cardId: card?.id ?? null, categoryId: body.categoryId, kind, amount: shownAmount,
      date: onlyThis ? tx!.date : date, note, currency, onCredit: card?.kind === 'CREDIT', monthOverride: override || null,
      installmentNo: credit && times > 1 ? 1 : onlyThis ? tx!.installmentNo : null, installmentCount: credit && times > 1 ? times : onlyThis ? tx!.installmentCount : null,
    }
    onDone()
    const r = await optimistic(qc, [{ key: ['fin', 'tx'], apply: (o, k) => {
      const list = (o as FinTx[]).filter((x) => x.id !== row.id && (!group || onlyThis || x.installmentGroup !== group))
      const [, , month, account] = k as [string, string, string, string]
      return inMonth(qc, month, row.date, row.monthOverride ?? null) && (!account || account === row.accountId) ? [row, ...list].sort((a, b) => b.date.localeCompare(a.date)) : list
    } }], () => tx ? api<unknown>(`/api/finance/transactions/${tx.id}`, { method: 'PUT', json: body }) : api<{ reward: FinReward }>('/api/finance/transactions', { method: 'POST', json: body }))
    if (r && !tx) onReward((r as { reward: FinReward }).reward)
    void refresh()
  }
  const remove = async (one: boolean) => {
    if (!tx || !(await confirm(t('finance.deleteConfirm')))) return
    onDone()
    await optimistic(qc, [{ key: ['fin', 'tx'], apply: (o) => (o as FinTx[]).filter((x) => x.id !== tx.id && (one || !group || x.installmentGroup !== group)) }],
      () => api(`/api/finance/transactions/${tx.id}${one ? '?only=true' : ''}`, { method: 'DELETE' }))
    void refresh()
  }
  const usableCards = cards.filter((c) => !c.archived || c.id === tx?.cardId)
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      {group && (
        <Segmented<'all' | 'one'> label={t('finance.changeWhich')} value={whole ? 'all' : 'one'} onChange={(x) => setWhole(x === 'all')}
          options={[{ value: 'all', label: t('finance.allInstallments') }, { value: 'one', label: t('finance.thisInstallment') }]} />
      )}
      {!onlyThis && (
        <Segmented<EntryKind> label={t('finance.kindExpense')} value={kind} onChange={(k) => { setKind(k); setCategoryId(''); if (!payTouched) { setPayWith(defaultFor(k)); setTimes(1) } }}
          options={[{ value: 'EXPENSE', label: t('finance.kindExpense') }, { value: 'INCOME', label: t('finance.kindIncome') }]} />
      )}
      <Field label={`${t('finance.amount')}${currency ? ` (${currency})` : ''}`}><Input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      {!onlyThis && (
        <Field label={kind === 'INCOME' ? t('finance.receiveIn') : t('finance.payWith')}>
          <NativeSelect value={payWith} onChange={(e) => { setPayWith((e.target as HTMLSelectElement).value); setPayTouched(true); setTimes(1) }}>
            <optgroup label={t('finance.fromAccount')}>
              {accounts.filter((a) => !a.archived || `a:${a.id}` === payWith).map((a) => <option key={a.id} value={`a:${a.id}`}>{a.name} · {a.currency}</option>)}
            </optgroup>
            {usableCards.length > 0 && (
              <optgroup label={t('finance.cards.title')}>
                {usableCards.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name} · {t(`finance.cards.kinds.${c.kind}`)}</option>)}
              </optgroup>
            )}
          </NativeSelect>
        </Field>
      )}
      {credit && !onlyThis && (
        <Field label={t('finance.installments')} hint={times > 1 ? t('finance.installmentsHint') : undefined}>
          <NativeSelect value={String(times)} onChange={(e) => setTimes(Number((e.target as HTMLSelectElement).value))}>
            {Array.from({ length: 24 }, (_, k) => k + 1).map((n) => (
              <option key={n} value={n}>{n === 1 ? t('finance.oneTime') : t('finance.times', { n, amount: v && v > 0 ? formatMoney(v / n, currency || 'BRL', lng) : '…' })}</option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field label={t('finance.category')}>
        <NativeSelect value={categoryId} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
          <option value="">{t('finance.noCategory')}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      {!onlyThis && <Field label={credit && times > 1 ? t('finance.purchaseDate') : t('finance.date')}><DateField value={date} onChange={setDate} /></Field>}
      {showRide && (
        <Field group label={t('finance.ride.label')} hint={t('finance.ride.hint')}>
          <styled.div role="radiogroup" aria-label={t('finance.ride.label')} display="flex" flexWrap="wrap" gap="2">
            {RIDES.map((r) => (
              <Chip key={r.code} mark="radio" role="radio" aria-checked={ride === r.code} active={ride === r.code} onClick={() => setRide(ride === r.code ? null : r.code)}>
                <span className="ride-chip"><img src={`/brands/${r.file}.webp`} alt="" width={18} height={18} className="ride-mark" />{r.name}</span>
              </Chip>
            ))}
          </styled.div>
        </Field>
      )}
      {!tx && kind === 'INCOME' && openDaysNear(payPlans.data ?? [], date).length > 0 && (
        <Field label={t('finance.pay.link')} hint={t('finance.pay.linkHint')}>
          <NativeSelect value={payLink} onChange={(e) => setPayLink((e.target as HTMLSelectElement).value)}>
            <option value="">{t('finance.pay.noLink')}</option>
            {openDaysNear(payPlans.data ?? [], date).map(({ plan, day }) => <option key={`${plan.id}|${day.dueOn}`} value={`${plan.id}|${day.dueOn}`}>{plan.name} · {shortDay(day.dueOn, lng)}</option>)}
          </NativeSelect>
        </Field>
      )}
      <Field label={t('finance.note')}><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={repeat && subscription ? t('finance.subs.namePlaceholder') : undefined} /></Field>
      {canRepeat && (
        <div>
          <Toggle checked={repeat} onChange={setRepeat} label={t('finance.repeatMonthly', { day: Number(date.slice(8, 10)) || 1 })} />
          {repeat && (
            <styled.div mt="2">
              <Toggle checked={subscription} onChange={setSubscription} label={t('finance.isSubscription')} />
              <Muted fontSize="12px" mt="1" px="4">{t('finance.isSubscriptionHint')}</Muted>
            </styled.div>
          )}
        </div>
      )}
      <Field label={t('finance.countsIn')} hint={t('finance.countsInHint')}>
        <styled.div display="flex" gap="2" alignItems="center">
          <Input type="month" value={override} onChange={(e) => setOverride(e.target.value)} aria-label={t('finance.countsIn')} placeholder={t('finance.countsInAuto')} />
          {override && <Button size="sm" variant="ghost" onClick={() => setOverride('')}>{t('finance.countsInClear')}</Button>}
        </styled.div>
        {!override && <Muted fontSize="12px" mt="1">{t('finance.countsInAuto')}</Muted>}
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {tx && !group && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void remove(false)}>{t('finance.delete')}</Button>}
      </ButtonRow>
      {tx && group && (
        <ButtonRow>
          <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void remove(false)}>{t('finance.deleteAll', { n: tx.installmentCount })}</Button>
          <Button variant="ghost" onClick={() => void remove(true)}>{t('finance.deleteOne')}</Button>
        </ButtonRow>
      )}
    </styled.div>
  )
}

/** What the whole purchase cost: the installments in the cache, or this one times the count. */
function groupTotal(qc: ReturnType<typeof useQueryClient>, tx: FinTx) {
  const seen = new Map<string, number>()
  for (const [, list] of qc.getQueriesData<FinTx[]>({ queryKey: ['fin', 'tx'] })) for (const x of list ?? []) if (x.installmentGroup === tx.installmentGroup) seen.set(x.id, x.amount)
  return seen.size === tx.installmentCount ? Math.round([...seen.values()].reduce((a, b) => a + b, 0) * 100) / 100 : Math.round(tx.amount * (tx.installmentCount ?? 1) * 100) / 100
}

/** An invoice payment or a prepaid top-up: shown, and undone by deleting it. */
function TransferView({ tx, label, onDone }: { tx: FinTx; label: string; onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const [hidden] = useHideValues()
  const remove = async () => {
    if (!(await confirm(t('finance.deleteConfirm')))) return
    onDone()
    await optimistic(qc, [{ key: ['fin', 'tx'], apply: (o) => (o as FinTx[]).filter((x) => x.id !== tx.id) }], () => api(`/api/finance/transactions/${tx.id}`, { method: 'DELETE' }))
    void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Card>
        <styled.p fontSize="15px">{label}</styled.p>
        <styled.p fontFamily="money" fontSize="22px" fontWeight="600" fontVariantNumeric="tabular-nums">{mask(hidden, formatMoney(tx.amount, tx.currency, i18n.language))}</styled.p>
        <Muted fontSize="12px">{tx.date}</Muted>
      </Card>
      <Muted fontSize="13px">{t('finance.cards.transferHint')}</Muted>
      <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>
    </styled.div>
  )
}

function RecurrenceSheet({ open, onClose, accounts, categories }: { open: boolean; onClose: () => void; accounts: FinAccount[]; categories: FinCategory[] }) {
  const { t, i18n } = useTranslation()
  const { data } = useRecurrences()
  const refresh = useRefresh()
  const [hidden] = useHideValues()
  const [kind, setKind] = useState<EntryKind>('EXPENSE')
  const [accountId, setAccountId] = useState(accounts.find((a) => !a.archived)?.id ?? '')
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('MONTHLY')
  const [startOn, setStartOn] = useState(todayIso())
  const [error, setError] = useState<string | null>(null)
  const cats = categories.filter((c) => c.kind === kind)

  const add = async () => {
    const v = parseMoney(amount)
    if (v === null || v <= 0) return setError(t('finance.invalidAmount'))
    try {
      await api('/api/finance/recurrences', { method: 'POST', json: { accountId, categoryId: categoryId || null, kind, amount: v, note, frequency, startOn } })
      await refresh(); setAmount(''); setNote(''); setError(null)
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async (id: string) => { await api(`/api/finance/recurrences/${id}`, { method: 'DELETE' }); void refresh() }
  return (
    <Sheet open={open} onClose={onClose} title={t('finance.recurrences')}>
      <Muted mb="4" fontSize="13px">{t('finance.recurrenceHelp')}</Muted>
      <styled.div display="flex" flexDirection="column" gap="2" mb="5">
        {(data ?? []).length === 0 && <EmptyState icon={Repeat}>{t('finance.recurrencesEmpty')}</EmptyState>}
        {(data ?? []).map((r) => {
          const a = accounts.find((x) => x.id === r.accountId)
          return (
            <styled.div key={r.id} display="flex" alignItems="center" gap="3" minH="48px">
              <styled.div flex="1" minW="0">
                <styled.p fontSize="sm" truncate>{r.note || t(r.kind === 'EXPENSE' ? 'finance.kindExpense' : 'finance.kindIncome')}</styled.p>
                <Muted fontSize="12px">{t(r.frequency === 'WEEKLY' ? 'finance.weekly' : r.frequency === 'YEARLY' ? 'finance.yearly' : 'finance.monthly')} · {t('finance.next')} {shortDay(r.nextOn, i18n.language)}{r.subscription ? ` · ${t('finance.subs.tag')}` : ''}</Muted>
              </styled.div>
              <styled.span fontFamily="money" fontSize="sm" color={r.kind === 'INCOME' ? 'positive' : 'gray.default'}>{mask(hidden, formatMoney(r.amount, a?.currency ?? 'BRL', i18n.language))}</styled.span>
              <styled.button type="button" aria-label={t('finance.delete')} onClick={() => void remove(r.id)} bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="2"><Trash size={20} weight="light" aria-hidden /></styled.button>
            </styled.div>
          )
        })}
      </styled.div>
      <Eyebrow2 text={t('finance.newRecurrence')} />
      <styled.div display="flex" flexDirection="column" gap="3">
        <Segmented<EntryKind> label={t('finance.kindExpense')} value={kind} onChange={(k) => { setKind(k); setCategoryId('') }}
          options={[{ value: 'EXPENSE', label: t('finance.kindExpense') }, { value: 'INCOME', label: t('finance.kindIncome') }]} />
        <Field label={t('finance.amount')}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
        <Field label={t('finance.account')}>
          <NativeSelect value={accountId} onChange={(e) => setAccountId((e.target as HTMLSelectElement).value)}>
            {accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
          </NativeSelect>
        </Field>
        <Field label={t('finance.category')}>
          <NativeSelect value={categoryId} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
            <option value="">{t('finance.noCategory')}</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </Field>
        <Segmented<RecurrenceFrequency> label={t('finance.frequency')} value={frequency} onChange={setFrequency}
          options={[{ value: 'WEEKLY', label: t('finance.weekly') }, { value: 'MONTHLY', label: t('finance.monthly') }, { value: 'YEARLY', label: t('finance.yearly') }]} />
        <Field label={t('finance.startOn')}><DateField value={startOn} onChange={setStartOn} /></Field>
        <Field label={t('finance.note')}><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></Field>
        {error && <Muted role="alert" color="negative">{error}</Muted>}
        <Button variant="solid" onClick={add}>{t('finance.save')}</Button>
      </styled.div>
    </Sheet>
  )
}

function Eyebrow2({ text }: { text: string }) {
  return <styled.p fontSize="13px" fontWeight="600" color="gray.11" mb="3">{text}</styled.p>
}

function ImportSheet({ open, onClose, accounts, categories }: { open: boolean; onClose: () => void; accounts: FinAccount[]; categories: FinCategory[] }) {
  const { t, i18n } = useTranslation()
  const refresh = useRefresh()
  const [accountId, setAccountId] = useState(accounts.find((a) => !a.archived)?.id ?? '')
  const [rows, setRows] = useState<FinImportRow[] | null>(null)
  const [cat, setCat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<number | null>(null)
  const acc = accounts.find((a) => a.id === accountId)
  const fresh = (rows ?? []).filter((r) => !r.duplicate)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null); setDone(null)
    if (file.size > 2 * 1024 * 1024) return setError(t('settings.photoInvalid'))
    try {
      const text = await file.text()
      setRows(await api<FinImportRow[]>('/api/finance/import/preview', { method: 'POST', json: { accountId, text } }))
    } catch (e) { setRows(null); setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const confirm = async () => {
    try {
      const items = fresh.map((r) => ({ date: r.date, description: r.description, amount: r.amount, kind: r.kind, hash: r.hash, categoryId: cat && categories.find((c) => c.id === cat)?.kind === r.kind ? cat : null }))
      const r = await api<{ imported: number }>('/api/finance/import/confirm', { method: 'POST', json: { accountId, items } })
      await refresh(); setDone(r.imported); setRows(null)
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  return (
    <Sheet open={open} onClose={() => { setRows(null); setDone(null); onClose() }} title={t('finance.import')}>
      <styled.div display="flex" flexDirection="column" gap="4">
        <Muted fontSize="13px">{t('finance.importHelp')}</Muted>
        <SoonBadge label={t('finance.openFinance.connect')} />
        <Field label={t('finance.importInto')}>
          <NativeSelect value={accountId} onChange={(e) => { setAccountId((e.target as HTMLSelectElement).value); setRows(null) }}>
            {accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
          </NativeSelect>
        </Field>
        <label>
          <input type="file" accept=".csv,.ofx,.qfx,text/csv" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
          <styled.span className="edge-chip" display="flex" alignItems="center" justifyContent="center" gap="2" minH="44px" borderRadius="control" bg="surface.panel" cursor="pointer" fontSize="sm">
            <UploadSimple size={20} weight="light" aria-hidden />{t('finance.chooseFile')}
          </styled.span>
        </label>
        {error && <Muted role="alert" color="negative">{error}</Muted>}
        {done !== null && <Muted color="positive">{t('finance.importDone', { count: done })}</Muted>}
        {rows && rows.length === 0 && <Muted>{t('finance.importEmpty')}</Muted>}
        {rows && rows.length > 0 && (
          <>
            <Muted>{t('finance.importRows', { count: rows.length })}</Muted>
            <Field label={t('finance.category')}>
              <NativeSelect value={cat} onChange={(e) => setCat((e.target as HTMLSelectElement).value)}>
                <option value="">{t('finance.noCategory')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
            <styled.div display="flex" flexDirection="column" maxH="240px" overflowY="auto">
              {rows.map((r) => (
                <styled.div key={r.hash} display="flex" alignItems="center" gap="3" minH="44px" opacity={r.duplicate ? 0.5 : 1}>
                  <styled.span fontSize="12px" color="muted" w="76px" flexShrink="0">{r.date}</styled.span>
                  <styled.span flex="1" fontSize="sm" truncate>{r.description}{r.duplicate ? ` · ${t('finance.importDup')}` : ''}</styled.span>
                  <styled.span fontFamily="money" fontSize="sm" color={r.kind === 'INCOME' ? 'positive' : 'gray.default'}>{formatMoney(r.amount, acc?.currency ?? 'BRL', i18n.language)}</styled.span>
                </styled.div>
              ))}
            </styled.div>
            <Button variant="solid" disabled={fresh.length === 0} onClick={confirm}>{t('finance.importConfirm', { n: fresh.length })}</Button>
          </>
        )}
      </styled.div>
    </Sheet>
  )
}

/** An entry opened from a list: first in full (the receipt), then the form when asked to edit. Transfers open their own view. */
export function TxPanel({ tx, onDone, onReward }: { tx: FinTx; onDone: () => void; onReward: (r: FinReward) => void }) {
  const { t } = useTranslation()
  const [edit, setEdit] = useState(false)
  const accs = useAccounts().data ?? []
  const cards = useCards().data ?? []
  const cats = useCategories().data ?? []
  if (tx.kind === 'TRANSFER') {
    const card = cards.find((c) => c.id === tx.cardId)
    return <TransferView tx={tx} label={tx.toAccountId ? t('finance.cards.topUpEntry', { card: card?.name ?? '' }) : t('finance.cards.payment', { card: card?.name ?? '' })} onDone={onDone} />
  }
  return edit
    ? <TxForm tx={tx} accounts={accs} cards={cards} categories={cats} onDone={onDone} onReward={onReward} />
    : <TxDetail tx={tx} accounts={accs} cards={cards} categories={cats} onEdit={() => setEdit(true)} />
}

export function EntriesTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const summary = useSummary()
  const accounts = useAccounts()
  const cardsQ = useCards()
  const categories = useCategories()
  const [month, setMonth] = useState<string | null>(null)
  const [accountId, setAccountId] = useState('')
  const [editing, setEditing] = useState<FinTx | 'new' | null>(null)
  const [draft, setDraft] = useState<AiExpenseDraft | null>(null)
  const [recOpen, setRecOpen] = useState(false)
  const [impOpen, setImpOpen] = useState(false)
  const [creating, setCreating] = useState(false)

  const m = month ?? summary.data?.month ?? todayIso().slice(0, 7)
  const tx = useTransactions(m, accountId)
  const period = usePeriod(m)
  const accs = accounts.data ?? []
  const cards = cardsQ.data ?? []
  const cats = categories.data ?? []
  const { title: label, range } = periodLabel(period.data, m, i18n.language)
  const cardOf = (x: FinTx) => cards.find((c) => c.id === x.cardId)
  const transferLabel = (x: FinTx) => x.toAccountId ? t('finance.cards.topUpEntry', { card: cardOf(x)?.name ?? '' }) : t('finance.cards.payment', { card: cardOf(x)?.name ?? '' })

  if (accounts.data && accs.filter((a) => !a.archived).length === 0) {
    return (
      <Card>
        <Muted>{t('finance.noAccountYet')}</Muted>
        <Button mt="4" variant="solid" onClick={() => setCreating(true)}>{t('finance.createAccount')}</Button>
        <Sheet open={creating} onClose={() => setCreating(false)} title={t('finance.newAccount')}><AccountForm acc={null} onDone={() => setCreating(false)} /></Sheet>
      </Card>
    )
  }
  return (
    <>
    <TwoCol asideFirst main={<>
      <styled.div display="flex" alignItems="center" justifyContent="space-between">
        <styled.button type="button" aria-label={t('finance.prevMonth')} onClick={() => setMonth(shiftMonth(m, -1))} bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="3"><CaretLeft size={20} weight="light" aria-hidden /></styled.button>
        <styled.div textAlign="center">
          <styled.p fontSize="sm">{label}</styled.p>
          {range && <Muted fontSize="12px">{range}</Muted>}
        </styled.div>
        <styled.button type="button" aria-label={t('finance.nextMonth')} onClick={() => setMonth(shiftMonth(m, 1))} bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="3"><CaretRight size={20} weight="light" aria-hidden /></styled.button>
      </styled.div>
      <NativeSelect value={accountId} onChange={(e) => setAccountId((e.target as HTMLSelectElement).value)} aria-label={t('finance.account')}>
        <option value="">{t('finance.allAccounts')}</option>
        {accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </NativeSelect>
      <Card density="dense">
        {(tx.data ?? []).length === 0 && <EmptyState icon={Receipt}>{t('finance.entriesEmpty')}</EmptyState>}
        {(tx.data ?? []).map((x) => <TxRow key={x.id} tx={x} categories={cats} cards={cards} title={x.kind === 'TRANSFER' ? transferLabel(x) : undefined} onOpen={() => setEditing(x)} />)}
      </Card>
    </>} aside={<>
      <Button variant="solid" icon={<Plus size={20} weight="regular" aria-hidden />} onClick={() => { setDraft(null); setEditing('new') }}>{t('finance.addEntry')}</Button>
      <ExpenseText onDraft={(d) => { setDraft(d); setEditing('new') }} />
      <ButtonRow>
        <Button variant="outline" icon={<UploadSimple size={20} weight="light" aria-hidden />} onClick={() => setImpOpen(true)}>{t('finance.import')}</Button>
        <Button variant="outline" icon={<ArrowsClockwise size={20} weight="light" aria-hidden />} onClick={() => setRecOpen(true)}>{t('finance.recurrences')}</Button>
      </ButtonRow>
      <SoonBadge />
    </>} />
      <Sheet open={editing !== null} onClose={() => { setEditing(null); setDraft(null) }} title={editing === 'new' ? t('finance.addEntry') : editing?.kind === 'TRANSFER' ? t('finance.editEntry') : t('finance.detail.title')}>
        {editing === 'new' && <TxForm tx={null} draft={draft} accounts={accs} cards={cards} categories={cats} onDone={() => { setEditing(null); setDraft(null) }} onReward={onReward} />}
        {editing !== null && editing !== 'new' && <TxPanel key={editing.id} tx={editing} onDone={() => setEditing(null)} onReward={onReward} />}
      </Sheet>
      <RecurrenceSheet open={recOpen} onClose={() => setRecOpen(false)} accounts={accs} categories={cats} />
      <ImportSheet open={impOpen} onClose={() => setImpOpen(false)} accounts={accs} categories={cats} />
    </>
  )
}
