import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Archive, Bank, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { SoonBadge } from '../../components/SoonBadge'
import { NavHint } from '../../components/NavHint'
import { CardGrid } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { optimistic, patchById, without } from '../../lib/optimistic'
import { useHideValues } from '../../lib/hideValues'
import { CURRENCIES, type AccountKind, type FinAccount, type FinCard } from '../../lib/types'
import { CurrencyIcon } from '../../components/CurrencyIcon'
import { Badge, Button, ButtonRow, Card, Field, IconSelect, Input, Muted, NativeSelect, Sheet, EmptyState } from '../../components/ui'
import { parseMoney, useAccounts, useCards, useRefresh } from './common'
import { CountMoney } from '../../lib/CountMoney'
import { CardForm, CardRow, InvoiceView, PrepaidView } from './Cards'
import { BankMark } from '../../components/BankMark'
import { INSTITUTIONS, institutionOf } from './institutions'

const KINDS: AccountKind[] = ['CHECKING', 'SALARY', 'WALLET', 'SAVINGS', 'INVESTMENT', 'CRYPTO']

export function AccountForm({ acc, onDone }: { acc: FinAccount | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [name, setName] = useState(acc?.name ?? '')
  // '' = not chosen yet (new account), 'other' = free name
  const [inst, setInst] = useState<string>(acc ? acc.institution ?? 'other' : '')
  const [kind, setKind] = useState<AccountKind>(acc?.kind ?? 'CHECKING')
  const [currency, setCurrency] = useState(acc?.currency ?? 'BRL')
  const [initial, setInitial] = useState(acc ? String(acc.initialBalance) : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (archived?: boolean) => {
    const init = initial.trim() ? parseMoney(initial) : 0
    if (kind !== 'WALLET' && !inst) return setError(t('finance.pickInstitution'))
    if (!name.trim()) return setError(t('finance.nameRequired'))
    if (init === null) return setError(t('finance.invalidAmount'))
    setError(null)
    const account = { name: name.trim(), kind, currency, initialBalance: init, institution: kind === 'WALLET' || inst === 'other' ? null : inst }
    // an edit in the same currency shows at once (a new starting balance moves the balance by the same amount)
    if (acc && acc.currency === currency) {
      onDone()
      const patch = patchById<FinAccount>(['fin'], acc.id, (a) => ({ ...account, archived: archived ?? a.archived, balance: a.balance + init - a.initialBalance }))
      if (await optimistic(qc, [patch], () => api(`/api/finance/accounts/${acc.id}`, { method: 'PUT', json: { account, archived } }).then(() => true))) void refresh()
      return
    }
    setBusy(true)
    try {
      if (acc) await api(`/api/finance/accounts/${acc.id}`, { method: 'PUT', json: { account, archived } })
      else await api('/api/finance/accounts', { method: 'POST', json: account })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!acc || !(await confirm(t('finance.deleteConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(['fin'], acc.id)], () => api(`/api/finance/accounts/${acc.id}`, { method: 'DELETE' }).then(() => true))) void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('finance.accountKind')} hint={kind === 'SALARY' ? t('finance.salaryHint') : undefined}>
        <NativeSelect value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value as AccountKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{t(`finance.kinds.${k}`)}</option>)}
        </NativeSelect>
      </Field>
      {kind !== 'WALLET' && (
        <Field group label={t('finance.institution')}>
          <styled.div role="radiogroup" aria-label={t('finance.institution')} display="grid" gridTemplateColumns="repeat(auto-fill, minmax(84px, 1fr))" gap="2">
            {INSTITUTIONS.map((i) => (
              <styled.button key={i.code} type="button" role="radio" aria-checked={inst === i.code} className="bank-tile"
                onClick={() => { const prev = institutionOf(inst); if (!name.trim() || name === prev?.name) setName(i.name); setInst(i.code) }}
                display="flex" flexDirection="column" alignItems="center" gap="1.5" py="2.5" px="1" borderRadius="control" bg="surface.panel" borderWidth="0" cursor="pointer" color="inherit">
                <BankMark inst={i} size={32} />
                <styled.span fontSize="11px" textAlign="center" lineHeight="1.2">{i.name}</styled.span>
              </styled.button>
            ))}
            <styled.button type="button" role="radio" aria-checked={inst === 'other'} className="bank-tile"
              onClick={() => { if (name === institutionOf(inst)?.name) setName(''); setInst('other') }}
              display="flex" flexDirection="column" alignItems="center" justifyContent="center" gap="1.5" py="2.5" px="1" borderRadius="control" bg="surface.panel" borderWidth="0" cursor="pointer" color="inherit">
              <Bank size={28} weight="light" aria-hidden />
              <styled.span fontSize="11px">{t('finance.otherInstitution')}</styled.span>
            </styled.button>
          </styled.div>
          <styled.div mt="2"><SoonBadge label={t('finance.openFinance.connect')} /></styled.div>
        </Field>
      )}
      {(kind === 'WALLET' || inst) && (
        <Field label={t('finance.accountName')} hint={inst && inst !== 'other' && kind !== 'WALLET' ? t('finance.accountNameHint') : undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus={inst === 'other'} />
        </Field>
      )}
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

/** An account's mark: its bank's logo, or the currency for wallets and accounts with no institution. */
export function AccountIcon({ acc, size = 36 }: { acc: FinAccount; size?: number }) {
  const inst = acc.kind === 'WALLET' ? undefined : institutionOf(acc.institution)
  return inst ? <BankMark inst={inst} size={size} /> : <CurrencyIcon code={acc.currency} size={size} />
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
      <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.newAccount')}</Button>
      <CardGrid>
        {accounts.map((a) => {
          const mine = (cards.data ?? []).filter((c) => c.accountId === a.id)
          return (
            <Card key={a.id} className="account-card edge-host" style={{ opacity: a.archived ? 0.55 : 1 }}>
              <styled.button type="button" onClick={() => setEditing(a)} className="edge-opener" display="flex" alignItems="center" gap="3" w="full" textAlign="left" bg="transparent" borderWidth="0" p="0" cursor="pointer" color="inherit"
                aria-label={`${t('finance.editAccount')}: ${a.name}`} _focusVisible={{ outline: '1px solid var(--focus)' }}>
                <AccountIcon acc={a} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <styled.p fontSize="15px">{a.name}</styled.p>
                  <Muted fontSize="12px">{t(`finance.kinds.${a.kind}`)} · {a.currency}</Muted>
                </div>
                <styled.div textAlign="right">
                  <styled.p fontSize="15px" color={a.balance < 0 ? 'negative' : 'gray.default'}><CountMoney value={a.balance} currency={a.currency} locale={i18n.language} hidden={hidden} /></styled.p>
                  {a.archived && <Badge>{t('finance.archived')}</Badge>}
                </styled.div>
              </styled.button>
              {mine.length > 0 && (
                <styled.div display="flex" flexDirection="column" gap="4" mt="4" pt="4" borderTopWidth="1px" borderColor="hairline">
                  {mine.map((c) => <CardRow key={c.id} card={c} accounts={accounts} onOpen={() => openCard(c)} />)}
                </styled.div>
              )}
              {!a.archived && (
                <styled.button type="button" className="edge-row" mt="3" w="full" minH="44px" px="3" display="flex" alignItems="center" gap="2" borderRadius="control" bg="transparent" borderWidth="0"
                  color="accent" fontSize="14px" cursor="pointer" onClick={() => setSheet({ mode: 'new', accountId: a.id })}>
                  <Plus size={18} weight="bold" aria-hidden />{t('finance.cards.new')}
                </styled.button>
              )}
            </Card>
          )
        })}
      </CardGrid>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
        <NavHint to="/mais/moedas">{t('hints.currencies')}</NavHint>
        <SoonBadge />
      </styled.div>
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
