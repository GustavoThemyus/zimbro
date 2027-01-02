import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImageSquare, Pause, Play, Plus, Repeat, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import { CountMoney } from '../../lib/CountMoney'
import type { FinAccount, FinCard, FinCategory, FinRecurrence, RecurrenceFrequency } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, DateField, EditButton, EmptyState, Field, Input, Muted, NativeSelect, Segmented, Sheet } from '../../components/ui'
import { parseMoney, shortDay, todayIso, useAccounts, useCards, useCategories, useRecurrences, useRefresh, useSummary } from './common'
import { SERVICES, monthlyCost, serviceLogo, serviceOf } from './subscriptions'
import { squareLogo, useSubLogoUrl } from './subLogo'

/** A service's mark: its first letter on its category colour (no brand files to keep up to date). */
/** A row's mark: the known service's logo, the user's own, or the first letter. */
function SubMark({ r, color }: { r: FinRecurrence; color?: string }) {
  const own = useSubLogoUrl(r.service ? null : r.id, r.logoVersion)
  return <ServiceMark name={r.note} color={color} service={r.service} own={own} />
}

function ServiceMark({ name, color, service, own }: { name: string; color?: string; service?: string | null; own?: string | null }) {
  if (service && serviceOf(service)) return <img aria-hidden className="service-mark service-logo" src={serviceLogo(service)} alt="" loading="lazy" decoding="async" />
  if (own) return <img aria-hidden className="service-mark service-logo" src={own} alt="" />
  return <span aria-hidden className="service-mark" style={{ background: color ?? 'var(--colors-surface-panel)' }}>{(name.trim()[0] ?? '?').toUpperCase()}</span>
}

function SubscriptionForm({ sub, accounts, cards, categories, onDone }: { sub: FinRecurrence | null; accounts: FinAccount[]; cards: FinCard[]; categories: FinCategory[]; onDone: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const confirm = useConfirm()
  const firstAccount = accounts.find((a) => !a.archived && a.kind !== 'SALARY')?.id ?? accounts.find((a) => !a.archived)?.id ?? ''
  const [name, setName] = useState(sub?.note ?? '')
  const [service, setService] = useState<string | null>(sub?.service ?? null)
  // the user's own logo, only with "Other": a new file waiting to upload, or the saved one marked to go
  const savedLogo = useSubLogoUrl(sub?.id, sub?.logoVersion)
  const [logo, setLogo] = useState<{ blob: Blob; url: string } | null>(null)
  const [dropLogo, setDropLogo] = useState(false)
  const shownLogo = logo?.url ?? (dropLogo ? null : savedLogo)
  const pickLogo = async (f: File | undefined) => {
    if (!f) return
    try { const blob = await squareLogo(f); setLogo({ blob, url: URL.createObjectURL(blob) }); setDropLogo(false) } catch { setError(t('finance.subs.logoBad')) }
  }
  const pick = (key: string | null) => {
    // the name follows the service unless the user typed their own
    const before = serviceOf(service)?.name
    if (!name.trim() || name === before) setName(key ? serviceOf(key)!.name : '')
    setService(key)
  }
  const [amount, setAmount] = useState(sub ? String(sub.amount).replace('.', ',') : '')
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(sub?.frequency ?? 'MONTHLY')
  const [next, setNext] = useState(sub?.nextOn ?? todayIso())
  const [payWith, setPayWith] = useState(sub?.cardId ? `c:${sub.cardId}` : `a:${sub?.accountId ?? firstAccount}`)
  const [categoryId, setCategoryId] = useState(sub?.categoryId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async () => {
    const v = parseMoney(amount)
    if (!name.trim()) return setError(t('finance.subs.nameRequired'))
    if (v === null || v <= 0) return setError(t('finance.invalidAmount'))
    setBusy(true); setError(null)
    const card = payWith.startsWith('c:') ? payWith.slice(2) : null
    const body = { kind: 'EXPENSE', amount: v, note: name.trim(), frequency, startOn: next, accountId: card ? null : payWith.slice(2), cardId: card, categoryId: categoryId || null, subscription: true, service: service ?? '' }
    try {
      const saved = await api<FinRecurrence>(sub ? `/api/finance/recurrences/${sub.id}` : '/api/finance/recurrences', { method: sub ? 'PUT' : 'POST', json: body })
      const had = !!sub?.logoVersion
      if (!service && logo) await api(`/api/finance/recurrences/${saved.id}/logo`, { method: 'PUT', body: logo.blob, headers: { 'Content-Type': logo.blob.type } })
      else if (had && (service || dropLogo)) await api(`/api/finance/recurrences/${saved.id}/logo`, { method: 'DELETE' })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  const setActive = async (on: boolean) => {
    if (!sub) return
    onDone()
    await api(`/api/finance/recurrences/${sub.id}/active`, { method: 'POST', json: { on } }); void refresh()
  }
  const remove = async () => {
    if (!sub || !(await confirm({ message: t('finance.subs.deleteConfirm'), danger: true }))) return
    onDone()
    await api(`/api/finance/recurrences/${sub.id}`, { method: 'DELETE' }); void refresh()
  }
  const past = next < todayIso()
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field group label={t('finance.subs.service')}>
        <styled.div role="radiogroup" aria-label={t('finance.subs.service')} display="grid" gridTemplateColumns="repeat(auto-fill, minmax(64px, 1fr))" gap="2" maxH="236px" overflowY="auto" p="1">
          {SERVICES.map((s) => (
            <styled.button key={s.key} type="button" role="radio" aria-checked={service === s.key} className="service-tile" data-active={service === s.key || undefined} onClick={() => pick(s.key)} title={s.name}>
              <img src={serviceLogo(s.key)} alt="" loading="lazy" decoding="async" />
              <span>{s.name}</span>
            </styled.button>
          ))}
          <styled.button type="button" role="radio" aria-checked={service === null} className="service-tile" data-active={service === null || undefined} onClick={() => pick(null)}>
            <span className="service-other" aria-hidden>+</span>
            <span>{t('finance.subs.other')}</span>
          </styled.button>
        </styled.div>
      </Field>
      {service === null && (
        <Field group label={t('finance.subs.logo')}>
          <styled.div display="flex" alignItems="center" gap="3">
            {shownLogo ? <img className="service-mark service-logo" src={shownLogo} alt="" /> : <span aria-hidden className="service-mark" style={{ background: 'var(--colors-surface-panel)' }}>{(name.trim()[0] ?? '?').toUpperCase()}</span>}
            <styled.label className="edge-chip btn-outline" display="inline-flex" alignItems="center" gap="2" minH="40px" px="3" borderRadius="control" cursor="pointer" fontSize="14px">
              <ImageSquare size={18} weight="light" aria-hidden />{shownLogo ? t('finance.subs.logoChange') : t('finance.subs.logoPick')}
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = '' }} />
            </styled.label>
            {shownLogo && <Button variant="ghost" size="sm" onClick={() => { setLogo(null); setDropLogo(true) }}>{t('common.remove')}</Button>}
          </styled.div>
        </Field>
      )}
      <Field label={t('finance.subs.name')}><Input value={name} autoFocus={!sub} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder={t('finance.subs.namePlaceholder')} /></Field>
      <Field label={t('finance.amount')}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Field>
      <Segmented<RecurrenceFrequency> label={t('finance.frequency')} value={frequency} onChange={setFrequency}
        options={[{ value: 'MONTHLY', label: t('finance.monthly') }, { value: 'YEARLY', label: t('finance.yearly') }, { value: 'WEEKLY', label: t('finance.weekly') }]} />
      <Field label={t('finance.subs.next')} hint={past && !sub ? t('finance.subs.pastHint') : undefined}><DateField value={next} onChange={setNext} /></Field>
      <Field label={t('finance.payWith')}>
        <NativeSelect value={payWith} onChange={(e) => setPayWith((e.target as HTMLSelectElement).value)}>
          <optgroup label={t('finance.fromAccount')}>
            {accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={`a:${a.id}`}>{a.name} · {a.currency}</option>)}
          </optgroup>
          {cards.some((c) => !c.archived) && (
            <optgroup label={t('finance.cards.title')}>
              {cards.filter((c) => !c.archived).map((c) => <option key={c.id} value={`c:${c.id}`}>{c.name} · {t(`finance.cards.kinds.${c.kind}`)}</option>)}
            </optgroup>
          )}
        </NativeSelect>
      </Field>
      <Field label={t('finance.category')}>
        <NativeSelect value={categoryId} onChange={(e) => setCategoryId((e.target as HTMLSelectElement).value)}>
          <option value="">{t('finance.noCategory')}</option>
          {categories.filter((c) => c.kind === 'EXPENSE').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </NativeSelect>
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {sub && (sub.active
          ? <Button variant="outline" icon={<Pause size={20} weight="light" aria-hidden />} onClick={() => void setActive(false)}>{t('finance.subs.pause')}</Button>
          : <Button variant="outline" icon={<Play size={20} weight="light" aria-hidden />} onClick={() => void setActive(true)}>{t('finance.subs.resume')}</Button>)}
      </ButtonRow>
      {sub && <Button variant="quiet" icon={<Trash size={20} weight="light" aria-hidden />} onClick={remove} alignSelf="flex-start">{t('finance.subs.delete')}</Button>}
    </styled.div>
  )
}

/** Every subscription in one place: what they cost a month together, and each one's next charge and where it's paid. */
export function SubscriptionsTab() {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const recs = useRecurrences()
  const accounts = useAccounts().data ?? []
  const cards = useCards().data ?? []
  const categories = useCategories().data ?? []
  const primary = useSummary().data?.primaryCurrency ?? 'BRL'
  const [editing, setEditing] = useState<FinRecurrence | 'new' | null>(null)
  const lng = i18n.language
  const subs = (recs.data ?? []).filter((r) => r.subscription)
  const active = subs.filter((r) => r.active)
  // one total per currency, the primary first
  const totals = active.reduce<Record<string, number>>((m, r) => ({ ...m, [r.currency]: (m[r.currency] ?? 0) + monthlyCost(r) }), {})
  const currencies = Object.keys(totals).sort((a, b) => (a === primary ? -1 : b === primary ? 1 : a.localeCompare(b)))
  const where = (r: FinRecurrence) => {
    const card = cards.find((c) => c.id === r.cardId)
    return card ? `${card.name}${card.last4 ? ` •••• ${card.last4}` : ''}` : accounts.find((a) => a.id === r.accountId)?.name ?? ''
  }
  return (
    <>
      <TwoCol main={<>
        <Card>
          <styled.p fontSize="13px" color="muted">{t('finance.subs.perMonth')}</styled.p>
          {currencies.length === 0
            ? <styled.p fontFamily="money" mt="1" fontSize="28px" fontWeight="600">{mask(hidden, formatMoney(0, primary, lng))}</styled.p>
            : currencies.map((c, k) => (
              <styled.p key={c} mt="1" fontSize={k === 0 ? '28px' : '17px'} fontWeight="600" fontVariantNumeric="tabular-nums">
                <CountMoney value={totals[c]} currency={c} locale={lng} hidden={hidden} />
              </styled.p>
            ))}
          <Muted mt="1" fontSize="12px">{t('finance.subs.count', { count: active.length })}{active.length > 0 && ` · ${t('finance.subs.perYear', { amount: mask(hidden, formatMoney((totals[primary] ?? 0) * 12, primary, lng)) })}`}</Muted>
        </Card>
        <Card density="dense">
          {recs.data && subs.length === 0 && <EmptyState icon={Repeat}>{t('finance.subs.empty')}</EmptyState>}
          {subs.map((r) => {
            const cat = categories.find((c) => c.id === r.categoryId)
            return (
              <styled.div key={r.id} display="flex" alignItems="center" gap="3" w="full" minH="60px" px="2" color="gray.12" opacity={r.active ? 1 : 0.55}>
                <SubMark r={r} color={cat?.color} />
                <styled.div flex="1" minW="0">
                  <styled.p fontSize="sm" truncate>{r.note}</styled.p>
                  <Muted fontSize="12px" display="flex" alignItems="center" gap="1.5">
                    <styled.span truncate>{r.active ? t('finance.subs.nextOn', { date: shortDay(r.nextOn, lng) }) : t('finance.subs.paused')} · {where(r)}</styled.span>
                  </Muted>
                </styled.div>
                <styled.div textAlign="right" flexShrink="0">
                  <styled.p fontFamily="money" fontSize="sm" fontVariantNumeric="tabular-nums">{mask(hidden, formatMoney(r.amount, r.currency, lng))}</styled.p>
                  <Muted fontSize="11px">{t(`finance.subs.per.${r.frequency}`)}</Muted>
                </styled.div>
                {!r.active && <Badge>{t('finance.subs.paused')}</Badge>}
                <EditButton label={`${t('common.edit')}: ${r.note}`} onClick={() => setEditing(r)} />
              </styled.div>
            )
          })}
        </Card>
      </>} aside={<>
        <Button variant="solid" icon={<Plus size={20} weight="regular" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.subs.add')}</Button>
        <Muted fontSize="13px">{t('finance.subs.help')}</Muted>
      </>} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('finance.subs.add') : t('finance.subs.edit')}>
        {editing !== null && <SubscriptionForm key={editing === 'new' ? 'new' : editing.id} sub={editing === 'new' ? null : editing} accounts={accounts} cards={cards} categories={categories} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
