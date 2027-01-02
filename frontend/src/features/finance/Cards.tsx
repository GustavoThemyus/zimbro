import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, Receipt } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { SoonBadge } from '../../components/SoonBadge'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { optimistic, patchById, without } from '../../lib/optimistic'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { CardKind, CardNetwork, FinAccount, FinCard, FinInvoice, FinInvoiceDetail } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Chip, EditButton, EmptyState, Field, IconRing, Input, Muted, NativeSelect, ProgressBar, Toggle } from '../../components/ui'
import { CATEGORY_COLORS, iconFor, parseMoney, shortDay, shortRange, useCategories, useRefresh } from './common'
import { CountMoney } from '../../lib/CountMoney'
import { CardFace, NetworkMark } from './CardFace'
import { NavHint } from '../../components/NavHint'
import { INSTITUTIONS, NETWORKS, institutionOf } from './institutions'

const KINDS: CardKind[] = ['CREDIT', 'DEBIT', 'PREPAID']

/** Creates or edits a card. Changing the closing or due day re-cuts only the open invoice onward; past invoices keep their dates. */
export function CardForm({ card, accounts, accountId, onDone }: { card: FinCard | null; accounts: FinAccount[]; accountId?: string; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const usable = accounts.filter((a) => !a.archived || a.id === card?.accountId)
  const [kind, setKind] = useState<CardKind>(card?.kind ?? 'CREDIT')
  const [account, setAccount] = useState(card?.accountId ?? accountId ?? usable[0]?.id ?? '')
  const [name, setName] = useState(card?.name ?? '')
  const [closing, setClosing] = useState(card?.closingDay ? String(card.closingDay) : '')
  const [due, setDue] = useState(card?.dueDay ? String(card.dueDay) : '')
  const [limit, setLimit] = useState(card?.limit ? String(card.limit).replace('.', ',') : '')
  const [autoPay, setAutoPay] = useState(card?.autoPay ?? false)
  const [color, setColor] = useState(card?.color && card.color !== '#8a8380' ? card.color : CATEGORY_COLORS[8])
  const [bank, setBank] = useState(card?.institution ?? '')
  const [network, setNetwork] = useState<CardNetwork | ''>(card?.network ?? '')
  const [last4, setLast4] = useState(card?.last4 ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const accountBank = institutionOf(usable.find((a) => a.id === account)?.institution)

  const save = async () => {
    if (!name.trim()) return setError(t('finance.nameRequired'))
    const c = Number(closing), d = Number(due)
    if (kind === 'CREDIT' && (!Number.isInteger(c) || !Number.isInteger(d) || c < 1 || c > 31 || d < 1 || d > 31)) return setError(t('finance.cards.dayRange'))
    const lim = limit.trim() ? parseMoney(limit) : null
    if (limit.trim() && (lim === null || lim <= 0)) return setError(t('finance.invalidAmount'))
    if (last4 && !/^\d{4}$/.test(last4)) return setError(t('finance.cards.last4Invalid'))
    setError(null)
    const body = { accountId: account, name: name.trim(), kind, closingDay: kind === 'CREDIT' ? c : null, dueDay: kind === 'CREDIT' ? d : null, limit: kind === 'CREDIT' ? lim : null, color, autoPay: kind === 'CREDIT' && autoPay,
      institution: bank || null, network: network || null, last4: last4 || null }
    // editing the same kind of card on the same account can't be refused for a reason the form must show: close at once
    if (card && card.kind === kind && card.accountId === account) {
      onDone()
      if (await optimistic(qc, [patchById<FinCard>(['fin'], card.id, () => ({ name: body.name, color, autoPay: body.autoPay, closingDay: body.closingDay, dueDay: body.dueDay, limit: body.limit, institution: body.institution, network: body.network, last4: body.last4 }))], () => api(`/api/finance/cards/${card.id}`, { method: 'PUT', json: body }).then(() => true))) void refresh()
      return
    }
    setBusy(true)
    try {
      await api(card ? `/api/finance/cards/${card.id}` : '/api/finance/cards', { method: card ? 'PUT' : 'POST', json: body })
      onDone(); void refresh()
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null
      setError(code === 'card_in_use' ? t('finance.cards.inUse') : code === 'currency_mismatch' ? t('finance.cards.currencyMismatch') : e instanceof ApiError ? e.message : t('auth.errors.network'))
    } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!card || !(await confirm(t('finance.cards.archiveConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(['fin'], card.id)], () => api(`/api/finance/cards/${card.id}`, { method: 'DELETE' }).then(() => true))) void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('finance.cards.name')} hint={t('finance.cards.nameHint')}><Input value={name} autoFocus={!card} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={t(`finance.cards.namePlaceholder.${kind}`)} /></Field>
      <Field group label={t('finance.cards.kind')} hint={t(`finance.cards.kindHelp.${kind}`)}>
        <styled.div role="radiogroup" aria-label={t('finance.cards.kind')} display="flex" flexWrap="wrap" gap="2">
          {KINDS.map((k) => (
            <Chip key={k} mark="radio" role="radio" aria-checked={kind === k} active={kind === k} onClick={() => setKind(k)}>{t(`finance.cards.kinds.${k}`)}</Chip>
          ))}
        </styled.div>
      </Field>
      <Field label={t('finance.cards.account')}>
        <NativeSelect value={account} onChange={(e) => setAccount((e.target as HTMLSelectElement).value)}>
          {usable.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}
        </NativeSelect>
      </Field>
      <Field label={t('finance.cards.bank')}>
        <NativeSelect value={bank} onChange={(e) => setBank((e.target as HTMLSelectElement).value)}>
          <option value="">{accountBank ? t('finance.cards.sameBank', { bank: accountBank.name }) : t('finance.cards.noBank')}</option>
          {INSTITUTIONS.filter((i) => i.code !== accountBank?.code).map((i) => <option key={i.code} value={i.code}>{i.name}</option>)}
        </NativeSelect>
      </Field>
      <Field group label={t('finance.cards.network')}>
        <styled.div role="radiogroup" aria-label={t('finance.cards.network')} display="flex" flexWrap="wrap" gap="2">
          {NETWORKS.map((n) => (
            <Chip key={n} mark="radio" role="radio" aria-checked={network === n} active={network === n} onClick={() => setNetwork(network === n ? '' : n)}>
              {n !== 'OTHER' && <NetworkMark network={n} height={12} />}<span className={n === 'OTHER' || n === 'MASTERCARD' ? undefined : 'sr-only'}>{t(`finance.cards.networks.${n}`)}</span>
            </Chip>
          ))}
        </styled.div>
      </Field>
      <Field label={t('finance.cards.last4')} hint={t('finance.cards.last4Hint')}>
        <Input inputMode="numeric" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1234" maxLength={4} />
      </Field>
      {kind === 'CREDIT' && (
        <>
          <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="3">
            <Field label={t('finance.cards.closingDay')}><Input inputMode="numeric" value={closing} onChange={(e) => setClosing(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="5" /></Field>
            <Field label={t('finance.cards.dueDay')}><Input inputMode="numeric" value={due} onChange={(e) => setDue(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="12" /></Field>
          </styled.div>
          <Muted fontSize="12px" mt="-2">{t('finance.cards.closingHint')}</Muted>
          <Field label={t('finance.cards.limit')}><Input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0,00" /></Field>
          <div>
            <Toggle checked={autoPay} onChange={setAutoPay} label={t('finance.cards.autoPay')} />
            <Muted fontSize="12px" mt="1" px="4">{t('finance.cards.autoPayHint')}</Muted>
          </div>
        </>
      )}
      {!(bank || accountBank) && <Field group label={t('finance.cards.color')}>
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {CATEGORY_COLORS.map((c) => (
            <styled.button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} w="28px" h="28px" borderRadius="full" borderWidth="0" cursor="pointer"
              style={{ background: c, boxShadow: color === c ? '0 0 0 2px var(--canvas), 0 0 0 4px ' + c : 'none' }} />
          ))}
        </styled.div>
      </Field>}
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {card && <Button variant="quiet" onClick={remove}>{t('finance.cards.archive')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

/** One line per card inside its account: the current invoice (credit) or the balance (prepaid). */
export function CardRow({ card: c, accounts, onOpen }: { card: FinCard; accounts: FinAccount[]; onOpen: () => void }) {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const lng = i18n.language
  const money = (v: number) => mask(hidden, formatMoney(v, c.currency, lng))
  return (
    <styled.button type="button" onClick={onOpen} className="edge-row" display="flex" flexDirection="column" gap="2" w="calc(100% + 16px)" m="-2" p="2" borderRadius="control" textAlign="left" bg="transparent" borderWidth="0" cursor="pointer" color="inherit"
      opacity={c.archived ? 0.55 : 1} _focusVisible={{ outline: '1px solid var(--focus)' }}>
      <styled.div display="flex" alignItems="center" gap="3" w="full">
        <CardFace card={c} accounts={accounts} />
        <styled.div flex="1" minW="0">
          <styled.p fontSize="14px" truncate>{c.name}{c.last4 && <styled.span color="muted"> •••• {c.last4}</styled.span>}</styled.p>
          <Muted fontSize="12px">
            {t(`finance.cards.kinds.${c.kind}`)}
            {c.current && ` · ${t('finance.cards.closes', { date: shortDay(c.current.closesOn, lng) })} · ${t('finance.cards.due', { date: shortDay(c.current.dueOn, lng) })}`}
          </Muted>
        </styled.div>
        <styled.div textAlign="right" flexShrink="0">
          {c.current && <><Muted fontSize="11px">{t('finance.cards.invoiceNow')}</Muted><styled.p fontSize="14px" fontVariantNumeric="tabular-nums">{money(c.current.total)}</styled.p></>}
          {c.balance !== null && <><Muted fontSize="11px">{t('finance.cards.balance')}</Muted><styled.p fontSize="14px" fontVariantNumeric="tabular-nums">{money(c.balance)}</styled.p></>}
          {c.archived && <Badge>{t('finance.cards.archived')}</Badge>}
        </styled.div>
      </styled.div>
      {c.limit && c.used !== null && (
        <styled.div display="flex" alignItems="center" gap="2" w="full">
          <styled.div flex="1"><ProgressBar label={c.name} value={Math.min(100, (c.used / c.limit) * 100)} /></styled.div>
          <Muted fontSize="11px" flexShrink="0" fontVariantNumeric="tabular-nums">{t('finance.cards.used', { used: money(c.used), limit: money(c.limit) })}</Muted>
        </styled.div>
      )}
    </styled.button>
  )
}

/** A credit card's invoice: step through them, see the purchases, pay or undo the payment. */
export function InvoiceView({ card, accounts, onEdit }: { card: FinCard; accounts: FinAccount[]; onEdit: () => void }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const refresh = useRefresh()
  const [hidden] = useHideValues()
  const categories = useCategories()
  const [invoiceId, setInvoiceId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lng = i18n.language
  const key = ['fin', 'invoice', card.id, invoiceId ?? 'now']
  const q = useQuery({ queryKey: key, queryFn: () => api<FinInvoiceDetail>(`/api/finance/cards/${card.id}/invoice${invoiceId ? `?invoice=${invoiceId}` : ''}`) })
  const inv = q.data?.invoice
  const acc = accounts.find((a) => a.id === card.accountId)
  const money = (v: number) => mask(hidden, formatMoney(v, card.currency, lng))

  const act = async (pay: boolean) => {
    if (!inv) return
    // paid / reopened shows at once (here and on the card line); balances follow from the server
    setError(null)
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const ok = await optimistic(qc, [patchById<FinInvoice>(['fin'], inv.id, () => ({ paidOn: pay ? today : null }))],
      () => api(`/api/finance/invoices/${inv.id}/pay`, { method: pay ? 'POST' : 'DELETE' }).then(() => true))
    if (ok) { await qc.invalidateQueries({ queryKey: ['fin', 'invoice', card.id] }); void refresh() }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <styled.div display="flex" flexDirection="column" alignItems="center" gap="2"><CardFace card={card} accounts={accounts} size="lg" /><NavHint to="/cartoes/desenhos">{t('finance.designs.link')}</NavHint></styled.div>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2">
        <styled.button type="button" aria-label={t('finance.cards.prev')} disabled={!q.data?.previousId} onClick={() => setInvoiceId(q.data!.previousId)}
          bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="3" _disabled={{ opacity: 0.3, cursor: 'default' }}><CaretLeft size={20} weight="light" aria-hidden /></styled.button>
        <styled.div textAlign="center">
          <styled.p fontSize="15px" fontWeight="600">{inv ? t('finance.cards.due', { date: shortDay(inv.dueOn, lng) }).replace(/^./, (x) => x.toUpperCase()) : ' '}</styled.p>
          {inv && <Muted fontSize="12px">{t('finance.cards.period', { range: shortRange(inv.start, inv.end, lng) })}</Muted>}
          <styled.div mt="1.5" display="flex" justifyContent="center"><SoonBadge label={t('finance.openFinance.invoice')} /></styled.div>
        </styled.div>
        <styled.button type="button" aria-label={t('finance.cards.next')} disabled={!q.data?.nextId} onClick={() => setInvoiceId(q.data!.nextId)}
          bg="transparent" borderWidth="0" cursor="pointer" color="muted" p="3" _disabled={{ opacity: 0.3, cursor: 'default' }}><CaretRight size={20} weight="light" aria-hidden /></styled.button>
      </styled.div>
      {inv && (
        <Card>
          <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
            <styled.p fontFamily="money" fontSize="24px" fontWeight="600" fontVariantNumeric="tabular-nums"><CountMoney value={inv.total} currency={card.currency} locale={lng} hidden={hidden} /></styled.p>
            <Badge tone={inv.paidOn ? 'positive' : undefined} pill>{inv.paidOn ? t('finance.cards.paid', { date: shortDay(inv.paidOn, lng) }) : inv.closed ? t('finance.cards.closed') : t('finance.cards.open')}</Badge>
          </styled.div>
          {!inv.paidOn && inv.total > 0 && acc && <Muted fontSize="12px" mt="2">{t('finance.cards.payFrom', { account: acc.name, amount: money(inv.total) })}</Muted>}
        </Card>
      )}
      <styled.div display="flex" flexDirection="column">
        {q.data && q.data.entries.length === 0 && <EmptyState icon={Receipt}>{t('finance.cards.empty')}</EmptyState>}
        {(q.data?.entries ?? []).map((x) => {
          const c = categories.data?.find((k) => k.id === x.categoryId)
          return (
            <styled.div key={x.id} display="flex" alignItems="center" gap="3" minH="52px">
              <IconRing icon={iconFor(c?.icon ?? 'tag')} size={32} color={c?.color} />
              <styled.div flex="1" minW="0">
                <styled.p fontSize="sm" truncate>{x.note || c?.name || t('finance.noCategory')}</styled.p>
                <Muted fontSize="12px">{shortDay(x.purchasedOn ?? x.date, lng)}{x.installmentCount ? ` · ${t('finance.installmentOf', { n: x.installmentNo, total: x.installmentCount })}` : ''}</Muted>
              </styled.div>
              <styled.span fontSize="sm" fontVariantNumeric="tabular-nums" color={x.kind === 'INCOME' ? 'positive' : 'gray.default'}>{x.kind === 'INCOME' ? '+' : ''}{money(x.amount)}</styled.span>
            </styled.div>
          )
        })}
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        {inv && !inv.paidOn && <Button variant="solid" disabled={inv.total <= 0} onClick={() => void act(true)}>{t('finance.cards.pay')}</Button>}
        {inv?.paidOn && <Button variant="outline" onClick={() => void act(false)}>{t('finance.cards.unpay')}</Button>}
        <EditButton label={t('finance.cards.editCard')} text={t('finance.cards.editCard')} onClick={onEdit} />
      </ButtonRow>
    </styled.div>
  )
}

/** A prepaid card: its balance and topping it up from the linked account. */
export function PrepaidView({ card, accounts, onEdit }: { card: FinCard; accounts: FinAccount[]; onEdit: () => void }) {
  const { t, i18n } = useTranslation()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [hidden] = useHideValues()
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [balance, setBalance] = useState(card.balance ?? 0)
  const acc = accounts.find((a) => a.id === card.accountId)
  const topUp = async () => {
    const v = parseMoney(amount)
    if (v === null || v <= 0) return setError(t('finance.invalidAmount'))
    // the balance goes up at once; the server's figure replaces it, and a failure puts it back
    setError(null); setAmount(''); setDone(true)
    const was = balance
    setBalance(was + v)
    const c = await optimistic(qc, [patchById<FinCard>(['fin'], card.id, (x) => ({ balance: (x.balance ?? 0) + v }))],
      () => api<FinCard>(`/api/finance/cards/${card.id}/topup`, { method: 'POST', json: { amount: v } }))
    if (c) { setBalance(c.balance ?? 0); void refresh() } else { setBalance(was); setDone(false) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <styled.div display="flex" flexDirection="column" alignItems="center" gap="2"><CardFace card={card} accounts={accounts} size="lg" /><NavHint to="/cartoes/desenhos">{t('finance.designs.link')}</NavHint></styled.div>
      <Card>
        <Muted fontSize="12px">{t('finance.cards.balance')}</Muted>
        <styled.p fontFamily="money" fontSize="24px" fontWeight="600" fontVariantNumeric="tabular-nums"><CountMoney value={balance} currency={card.currency} locale={i18n.language} hidden={hidden} /></styled.p>
      </Card>
      <Field label={t('finance.cards.topUpAmount')} hint={acc ? t('finance.cards.topUpFrom', { account: acc.name }) : undefined}>
        <Input inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setDone(false) }} placeholder="0,00" />
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      {done && <Muted role="status" color="positive">{t('finance.cards.topUpDone')}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={topUp}>{t('finance.cards.topUp')}</Button>
        <EditButton label={t('finance.cards.editCard')} text={t('finance.cards.editCard')} onClick={onEdit} />
      </ButtonRow>
    </styled.div>
  )
}
