import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsLeftRight, PencilSimple } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { FinAccount, FinCard, FinCategory, FinTx } from '../../lib/types'
import { Button, IconRing, Muted } from '../../components/ui'
import { iconFor, shortDay } from './common'
import { CardFace } from './CardFace'
import { rideOf } from './subscriptions'

const signed = (x: FinTx, text: string) => `${x.kind === 'INCOME' ? '+' : x.kind === 'TRANSFER' ? '' : '−'}${text}`
const monthName = (ym: string, lng: string) => new Intl.DateTimeFormat(lng, { month: 'long', year: 'numeric' }).format(new Date(`${ym}-01T12:00:00`))
const longDay = (iso: string, lng: string) => new Intl.DateTimeFormat(lng, { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(`${iso}T12:00:00`))

/** One entry in a list: its category ring, what it was, where it was paid and the signed amount. */
export function TxRow({ tx: x, categories, cards, title, onOpen }: { tx: FinTx; categories: FinCategory[]; cards: FinCard[]; title?: string; onOpen: () => void }) {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const c = categories.find((k) => k.id === x.categoryId)
  const transfer = x.kind === 'TRANSFER'
  const card = cards.find((k) => k.id === x.cardId)
  const meta = [shortDay(x.date, i18n.language), !transfer && x.note && c ? c.name : null, !transfer && card ? card.name : null,
    x.installmentCount ? t('finance.installmentOf', { n: x.installmentNo, total: x.installmentCount }) : null,
    x.monthOverride ? t('finance.monthMoved', { month: monthName(x.monthOverride, i18n.language) }) : null].filter(Boolean).join(' · ')
  return (
    <styled.button type="button" onClick={onOpen} className="edge-row" display="flex" alignItems="center" gap="3" w="full" minH="56px" px="2" borderRadius="control" bg="transparent" borderWidth="0" cursor="pointer" color="gray.12" textAlign="left">
      {rideOf(x.ride) ? <img src={`/brands/${rideOf(x.ride)!.file}.webp`} alt={rideOf(x.ride)!.name} width={36} height={36} className="ride-mark" />
        : <IconRing icon={transfer ? ArrowsLeftRight : iconFor(c?.icon ?? 'tag')} size={36} color={transfer ? undefined : c?.color} />}
      <styled.div flex="1" minW="0">
        <styled.p fontSize="sm" truncate>{title ?? (x.note || c?.name || t('finance.noCategory'))}</styled.p>
        <Muted fontSize="12px">{meta}</Muted>
      </styled.div>
      <styled.span fontSize="sm" flexShrink="0" fontVariantNumeric="tabular-nums" color={x.kind === 'INCOME' ? 'positive' : transfer ? 'muted' : 'gray.default'}>{mask(hidden, signed(x, formatMoney(x.amount, x.currency, i18n.language)))}</styled.span>
    </styled.button>
  )
}

/** An entry in full, like a receipt in the app's own look: the amount up top, then each fact on its own line. */
export function TxDetail({ tx: x, accounts, cards, categories, onEdit }: { tx: FinTx; accounts: FinAccount[]; cards: FinCard[]; categories: FinCategory[]; onEdit: () => void }) {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const lng = i18n.language
  const c = categories.find((k) => k.id === x.categoryId)
  const card = cards.find((k) => k.id === x.cardId)
  const account = accounts.find((a) => a.id === x.accountId)
  type Line = { label: string; value: ReactNode }
  const rows = ([
    { label: t('finance.date'), value: longDay(x.date, lng) },
    x.purchasedOn && x.purchasedOn !== x.date ? { label: t('finance.detail.purchasedOn'), value: longDay(x.purchasedOn, lng) } : null,
    { label: t('finance.category'), value: <styled.span display="inline-flex" alignItems="center" gap="2"><span aria-hidden className="dot" style={{ background: c?.color ?? '#8a8380' }} />{c?.name ?? t('finance.noCategory')}</styled.span> },
    card ? { label: t('finance.detail.card'), value: <styled.span display="inline-flex" alignItems="center" gap="2"><CardFace card={card} accounts={accounts} />{card.name}{card.last4 ? ` •••• ${card.last4}` : ''}</styled.span> } : null,
    account ? { label: t('finance.account'), value: account.name } : null,
    x.installmentCount ? { label: t('finance.detail.installment'), value: t('finance.installmentOf', { n: x.installmentNo, total: x.installmentCount }) } : null,
    x.onCredit ? { label: t('finance.detail.paidHow'), value: t('finance.detail.onInvoice') } : null,
    x.monthOverride ? { label: t('finance.countsIn'), value: monthName(x.monthOverride, lng) } : null,
    rideOf(x.ride) ? { label: t('finance.ride.label'), value: rideOf(x.ride)!.name } : null,
    x.recurrenceId ? { label: t('finance.detail.repeats'), value: t('finance.detail.recurring') } : null,
  ] as (Line | null)[]).filter((r): r is Line => r !== null)
  return (
    <styled.div display="flex" flexDirection="column" gap="5">
      <styled.div display="flex" flexDirection="column" alignItems="center" gap="2" textAlign="center" pt="1">
        {rideOf(x.ride) ? <img src={`/brands/${rideOf(x.ride)!.file}.webp`} alt={rideOf(x.ride)!.name} width={48} height={48} className="ride-mark" />
          : <IconRing icon={iconFor(c?.icon ?? 'tag')} size={48} color={c?.color} />}
        <styled.p fontSize="15px" color="muted">{x.note || c?.name || t('finance.noCategory')}</styled.p>
        <styled.p fontSize="32px" fontWeight="600" lineHeight="1.1" fontVariantNumeric="tabular-nums" color={x.kind === 'INCOME' ? 'positive' : 'gray.default'}>
          {mask(hidden, signed(x, formatMoney(x.amount, x.currency, lng)))}
        </styled.p>
      </styled.div>
      <styled.dl m="0" display="flex" flexDirection="column" borderTopWidth="1px" borderColor="hairline">
        {rows.map((r) => (
          <styled.div key={r.label} display="flex" alignItems="center" justifyContent="space-between" gap="4" py="3" borderBottomWidth="1px" borderColor="hairline">
            <styled.dt fontSize="13px" color="muted" flexShrink="0">{r.label}</styled.dt>
            <styled.dd m="0" fontSize="14px" textAlign="right" minW="0">{r.value}</styled.dd>
          </styled.div>
        ))}
      </styled.dl>
      <Button variant="outline" icon={<PencilSimple size={20} weight="light" aria-hidden />} onClick={onEdit}>{t('finance.detail.edit')}</Button>
    </styled.div>
  )
}
