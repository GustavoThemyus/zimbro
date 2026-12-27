import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Archive, Bank, CreditCard, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import { CURRENCIES, type AccountKind, type FinAccount, type FinCard } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Badge, Button, ButtonRow, Card, Field, IconSelect, Input, Muted, NativeSelect, Sheet, EmptyState } from '../../components/ui'
import { parseMoney, useAccounts, useCards, useRefresh } from './common'
import { CardForm, CardRow, InvoiceView, PrepaidView } from './Cards'

const KINDS: AccountKind[] = ['CHECKING', 'WALLET', 'SAVINGS', 'INVESTMENT', 'CRYPTO']

export function AccountForm({ acc, onDone }: { acc: FinAccount | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const [name, setName] = useState(acc?.name ?? '')
  const [kind, setKind] = useState<AccountKind>(acc?.kind ?? 'CHECKING')
  const [currency, setCurrency] = useState(acc?.currency ?? 'BRL')
  const [initial, setInitial] = useState(acc ? String(acc.initialBalance) : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (archived?: boolean) => {
    const init = initial.trim() ? parseMoney(initial) : 0
    if (!name.trim()) return setError(t('finance.nameRequired'))
    if (init === null) return setError(t('finance.invalidAmount'))
    setBusy(true); setError(null)
    try {
      const account = { name: name.trim(), kind, currency, initialBalance: init }
      if (acc) await api(`/api/finance/accounts/${acc.id}`, { method: 'PUT', json: { account, archived } })
      else await api('/api/finance/accounts', { method: 'POST', json: account })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!acc || !(await confirm(t('finance.deleteConfirm')))) return
    await api(`/api/finance/accounts/${acc.id}`, { method: 'DELETE' }); onDone(); void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('finance.accountName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
      <Field label={t('finance.accountKind')}>
        <NativeSelect value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value as AccountKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{t(`finance.kinds.${k}`)}</option>)}
        </NativeSelect>
      </Field>
      <Field group label={t('finance.currency')} hint={acc ? t('finance.currencyLocked') : undefined}>
        <IconSelect label={t('finance.currency')} value={currency} onChange={setCurrency}
          options={CURRENCIES.map((c) => ({ value: c.code, label: c.code, icon: <CurrencyIcon code={c.code} size={24} /> }))} />
      </Field>
      <Field label={t('finance.initialBalance')}><Input inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} placeholder="0,00" /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={() => void save(acc?.archived)} disabled={busy}>{t('finance.save')}</Button>
        {acc && <Button variant="outline" icon={<Archive size={20} weight="light" aria-hidden />} onClick={() => void save(!acc.archived)} disabled={busy}>{acc.archived ? t('finance.unarchive') : t('finance.archive')}</Button>}
      </ButtonRow>
      {acc && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
    </styled.div>
  )
}

type CardSheet = { mode: 'new'; accountId: string } | { mode: 'edit'; card: FinCard } | { mode: 'view'; card: FinCard }

export function AccountsTab() {
  const { t, i18n } = useTranslation()
  const { data } = useAccounts()
  const cards = useCards()
  const [hidden] = useHideValues()
  const [editing, setEditing] = useState<FinAccount | 'new' | null>(null)
  const [sheet, setSheet] = useState<CardSheet | null>(null)
  const accounts = data ?? []
  const openCard = (c: FinCard) => setSheet(c.kind === 'DEBIT' || c.archived ? { mode: 'edit', card: c } : { mode: 'view', card: c })
  const cardTitle = !sheet ? '' : sheet.mode === 'new' ? t('finance.cards.new') : sheet.mode === 'edit' ? t('finance.cards.edit') : sheet.card.name
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      {accounts.length === 0 && <EmptyState icon={Bank}>{t('finance.accountsEmpty')}</EmptyState>}
      <CardGrid>
        {accounts.map((a) => {
          const mine = (cards.data ?? []).filter((c) => c.accountId === a.id)
          return (
            <Card key={a.id} className="account-card" style={{ opacity: a.archived ? 0.55 : 1 }}>
              <styled.button type="button" onClick={() => setEditing(a)} display="flex" alignItems="center" gap="3" w="full" textAlign="left" bg="transparent" borderWidth="0" p="0" cursor="pointer" color="inherit"
                aria-label={`${t('finance.editAccount')}: ${a.name}`} _focusVisible={{ outline: '1px solid var(--focus)' }}>
                <CurrencyIcon code={a.currency} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <styled.p fontSize="15px">{a.name}</styled.p>
                  <Muted fontSize="12px">{t(`finance.kinds.${a.kind}`)} · {a.currency}</Muted>
                </div>
                <styled.div textAlign="right">
                  <styled.p fontSize="15px" color={a.balance < 0 ? 'negative' : 'gray.default'}>{mask(hidden, formatMoney(a.balance, a.currency, i18n.language))}</styled.p>
                  {a.archived && <Badge>{t('finance.archived')}</Badge>}
                </styled.div>
              </styled.button>
              {mine.length > 0 && (
                <styled.div display="flex" flexDirection="column" gap="4" mt="4" pt="4" borderTopWidth="1px" borderColor="hairline">
                  {mine.map((c) => <CardRow key={c.id} card={c} onOpen={() => openCard(c)} />)}
                </styled.div>
              )}
              {!a.archived && (
                <Button mt="3" size="sm" variant="ghost" icon={<CreditCard size={18} weight="light" aria-hidden />} onClick={() => setSheet({ mode: 'new', accountId: a.id })}>{t('finance.cards.new')}</Button>
              )}
            </Card>
          )
        })}
      </CardGrid>
      <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.newAccount')}</Button>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('finance.newAccount') : t('finance.editAccount')}>
        {editing !== null && <AccountForm acc={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={sheet !== null} onClose={() => setSheet(null)} title={cardTitle}>
        {sheet?.mode === 'new' && <CardForm card={null} accounts={accounts} accountId={sheet.accountId} onDone={() => setSheet(null)} />}
        {sheet?.mode === 'edit' && <CardForm card={sheet.card} accounts={accounts} onDone={() => setSheet(null)} />}
        {sheet?.mode === 'view' && sheet.card.kind === 'CREDIT' && <InvoiceView card={sheet.card} accounts={accounts} onEdit={() => setSheet({ mode: 'edit', card: sheet.card })} />}
        {sheet?.mode === 'view' && sheet.card.kind === 'PREPAID' && <PrepaidView card={sheet.card} accounts={accounts} onEdit={() => setSheet({ mode: 'edit', card: sheet.card })} />}
      </Sheet>
    </styled.div>
  )
}
