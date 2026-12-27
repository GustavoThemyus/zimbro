import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { optimistic, tempId } from '../../lib/optimistic'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, CaretLeft, CaretRight, Plus, Receipt, Repeat, Trash, UploadSimple } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { AiExpenseDraft, EntryKind, FinAccount, FinCategory, FinImportRow, FinReward, FinTx } from '../../lib/types'
import { Button, ButtonRow, Card, Field, IconRing, Input, Muted, NativeSelect, Segmented, Sheet, EmptyState } from '../../components/ui'
import { AccountForm } from './AccountsTab'
import { ExpenseText } from '../ai/ExpenseText'
import { iconFor, parseMoney, shiftMonth, todayIso, useAccounts, useCategories, useRecurrences, useRefresh, useSummary, useTransactions } from './common'

function TxForm({ tx, draft, accounts, categories, onDone, onReward }: { tx: FinTx | null; draft?: AiExpenseDraft | null; accounts: FinAccount[]; categories: FinCategory[]; onDone: () => void; onReward: (r: FinReward) => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const [kind, setKind] = useState<EntryKind>(tx?.kind ?? draft?.kind ?? 'EXPENSE')
  const [accountId, setAccountId] = useState(tx?.accountId ?? draft?.accountId ?? accounts.find((a) => !a.archived)?.id ?? '')
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? draft?.categoryId ?? '')
  const [amount, setAmount] = useState(tx ? String(tx.amount) : draft ? String(draft.amount).replace('.', ',') : '')
  const [date, setDate] = useState(tx?.date ?? draft?.date ?? todayIso())
  const [note, setNote] = useState(tx?.note ?? draft?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cats = categories.filter((c) => c.kind === kind)
  const acc = accounts.find((a) => a.id === accountId)

  const save = async () => {
    const v = parseMoney(amount)
    if (v === null || v <= 0) return setError(t('finance.invalidAmount'))
    setBusy(true); setError(null)
    // instant: the sheet closes and the entry shows in the list at once; balances catch up when the server answers
    const body = { accountId, categoryId: categoryId && cats.some((c) => c.id === categoryId) ? categoryId : null, kind, amount: v, date, note }
    const row: FinTx = { id: tx?.id ?? tempId(), ...body, currency: acc?.currency ?? tx?.currency ?? '' }
    onDone()
    const r = await optimistic(qc, [{ key: ['fin', 'tx'], apply: (o, k) => {
      const list = (o as FinTx[]).filter((x) => x.id !== row.id)
      const [, , month, account] = k as [string, string, string, string]
      return date.startsWith(month) && (!account || account === accountId) ? [row, ...list].sort((a, b) => b.date.localeCompare(a.date)) : list
    } }], () => tx ? api<unknown>(`/api/finance/transactions/${tx.id}`, { method: 'PUT', json: body }) : api<{ reward: FinReward }>('/api/finance/transactions', { method: 'POST', json: body }))
    if (r && !tx) onReward((r as { reward: FinReward }).reward)
    void refresh()
  }
  const remove = async () => {
    if (!tx || !(await confirm(t('finance.deleteConfirm')))) return
    onDone()
    await optimistic(qc, [{ key: ['fin', 'tx'], apply: (o) => (o as FinTx[]).filter((x) => x.id !== tx.id) }],
      () => api(`/api/finance/transactions/${tx.id}`, { method: 'DELETE' }))
    void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Segmented<EntryKind> label={t('finance.kindExpense')} value={kind} onChange={(k) => { setKind(k); setCategoryId('') }}
        options={[{ value: 'EXPENSE', label: t('finance.kindExpense') }, { value: 'INCOME', label: t('finance.kindIncome') }]} />
      <Field label={`${t('finance.amount')}${acc ? ` (${acc.currency})` : ''}`}><Input inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Field label={t('finance.account')}>
        <NativeSelect value={accountId} onChange={(e) => setAccountId((e.target as HTMLSelectElement).value)}>
          {accounts.filter((a) => !a.archived || a.id === accountId).map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </NativeSelect>
      </Field>
      <Field label={t('finance.category')}>
        <NativeSelect value={categoryId} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
          <option value="">{t('finance.noCategory')}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      <Field label={t('finance.date')}><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label={t('finance.note')}><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {tx && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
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
  const [frequency, setFrequency] = useState<'WEEKLY' | 'MONTHLY'>('MONTHLY')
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
                <Muted fontSize="12px">{t(r.frequency === 'WEEKLY' ? 'finance.weekly' : 'finance.monthly')} · {t('finance.next')} {r.nextOn}</Muted>
              </styled.div>
              <styled.span fontSize="sm" color={r.kind === 'INCOME' ? 'positive' : 'gray.default'}>{mask(hidden, formatMoney(r.amount, a?.currency ?? 'BRL', i18n.language))}</styled.span>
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
        <Segmented<'WEEKLY' | 'MONTHLY'> label={t('finance.frequency')} value={frequency} onChange={setFrequency}
          options={[{ value: 'WEEKLY', label: t('finance.weekly') }, { value: 'MONTHLY', label: t('finance.monthly') }]} />
        <Field label={t('finance.startOn')}><Input type="date" value={startOn} onChange={(e) => setStartOn(e.target.value)} /></Field>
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
        {done !== null && <Muted color="positive">{t('finance.importDone', { n: done })}</Muted>}
        {rows && rows.length === 0 && <Muted>{t('finance.importEmpty')}</Muted>}
        {rows && rows.length > 0 && (
          <>
            <Muted>{t('finance.importRows', { n: rows.length })}</Muted>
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
                  <styled.span fontSize="sm" color={r.kind === 'INCOME' ? 'positive' : 'gray.default'}>{formatMoney(r.amount, acc?.currency ?? 'BRL', i18n.language)}</styled.span>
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

export function EntriesTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const summary = useSummary()
  const accounts = useAccounts()
  const categories = useCategories()
  const [month, setMonth] = useState<string | null>(null)
  const [accountId, setAccountId] = useState('')
  const [editing, setEditing] = useState<FinTx | 'new' | null>(null)
  const [draft, setDraft] = useState<AiExpenseDraft | null>(null)
  const [recOpen, setRecOpen] = useState(false)
  const [impOpen, setImpOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [hidden] = useHideValues()
  const m = month ?? summary.data?.month ?? todayIso().slice(0, 7)
  const tx = useTransactions(m, accountId)
  const accs = accounts.data ?? []
  const cats = categories.data ?? []
  const rawLabel = new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(`${m}-01T12:00:00`))
  const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1)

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
        <styled.span fontSize="sm">{label}</styled.span>
        <styled.button type="button" aria-label={t('finance.nextMonth')} onClick={() => setMonth(shiftMonth(m, 1))} bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="3"><CaretRight size={20} weight="light" aria-hidden /></styled.button>
      </styled.div>
      <NativeSelect value={accountId} onChange={(e) => setAccountId((e.target as HTMLSelectElement).value)} aria-label={t('finance.account')}>
        <option value="">{t('finance.allAccounts')}</option>
        {accs.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </NativeSelect>
      <Card density="dense">
        {(tx.data ?? []).length === 0 && <EmptyState icon={Receipt}>{t('finance.entriesEmpty')}</EmptyState>}
        {(tx.data ?? []).map((x) => {
          const c = cats.find((k) => k.id === x.categoryId)
          const I = iconFor(c?.icon ?? 'tag')
          return (
            <styled.button key={x.id} type="button" onClick={() => setEditing(x)} display="flex" alignItems="center" gap="3" w="full" minH="56px" px="2" borderRadius="control" bg="transparent" borderWidth="0" cursor="pointer" color="gray.12" textAlign="left">
              <IconRing icon={I} size={36} color={c?.color} />
              <styled.div flex="1" minW="0">
                <styled.p fontSize="sm" truncate>{x.note || c?.name || t('finance.noCategory')}</styled.p>
                <Muted fontSize="12px">{x.date}{x.note && c ? ` · ${c.name}` : ''}</Muted>
              </styled.div>
              <styled.span fontSize="sm" color={x.kind === 'INCOME' ? 'positive' : 'gray.default'}>{mask(hidden, `${x.kind === 'INCOME' ? '+' : '−'}${formatMoney(x.amount, x.currency, i18n.language)}`)}</styled.span>
            </styled.button>
          )
        })}
      </Card>
    </>} aside={<>
      <ExpenseText onDraft={(d) => { setDraft(d); setEditing('new') }} />
      <Button variant="solid" icon={<Plus size={20} weight="regular" aria-hidden />} onClick={() => { setDraft(null); setEditing('new') }}>{t('finance.addEntry')}</Button>
      <ButtonRow>
        <Button variant="outline" icon={<UploadSimple size={20} weight="light" aria-hidden />} onClick={() => setImpOpen(true)}>{t('finance.import')}</Button>
        <Button variant="outline" icon={<ArrowsClockwise size={20} weight="light" aria-hidden />} onClick={() => setRecOpen(true)}>{t('finance.recurrences')}</Button>
      </ButtonRow>
    </>} />
      <Sheet open={editing !== null} onClose={() => { setEditing(null); setDraft(null) }} title={editing === 'new' ? t('finance.addEntry') : t('finance.editEntry')}>
        {editing !== null && <TxForm tx={editing === 'new' ? null : editing} draft={editing === 'new' ? draft : null} accounts={accs} categories={cats} onDone={() => { setEditing(null); setDraft(null) }} onReward={onReward} />}
      </Sheet>
      <RecurrenceSheet open={recOpen} onClose={() => setRecOpen(false)} accounts={accs} categories={cats} />
      <ImportSheet open={impOpen} onClose={() => setImpOpen(false)} accounts={accs} categories={cats} />
    </>
  )
}
