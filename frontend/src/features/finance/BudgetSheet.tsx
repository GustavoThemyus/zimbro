import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ApiError, api } from '../../lib/api'
import { CURRENCIES, type FinBudgetTotal, type FinCategory } from '../../lib/types'
import { Button, Field, IconRing, Input, Muted, NativeSelect, Sheet } from '../../components/ui'
import { iconFor, parseMoney, useRefresh } from './common'

const asText = (v: number | null | undefined) => (v ? String(v).replace('.', ',') : '')

/**
 * The month's ceilings in one place: one for all spending and one per expense category. Each counts the same month the
 * rest of the app uses (your month window, the month an entry was moved to, card invoices and installments).
 */
export function BudgetSheet({ open, onClose, total, primary, categories }: { open: boolean; onClose: () => void; total: FinBudgetTotal | null | undefined; primary: string; categories: FinCategory[] }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const expense = categories.filter((c) => c.kind === 'EXPENSE')
  const [amount, setAmount] = useState(asText(total?.limit))
  const [currency, setCurrency] = useState(total?.currency ?? primary)
  const [limits, setLimits] = useState<Record<string, string>>(() => Object.fromEntries(expense.map((c) => [c.id, asText(c.monthlyLimit)])))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const all = amount.trim() ? parseMoney(amount) : null
    if (amount.trim() && (all === null || all <= 0)) return setError(t('finance.invalidAmount'))
    const changed: { c: FinCategory; v: number | null }[] = []
    for (const c of expense) {
      const raw = (limits[c.id] ?? '').trim()
      const v = raw ? parseMoney(raw) : null
      if (raw && (v === null || v <= 0)) return setError(t('finance.budget.invalidFor', { name: c.name }))
      if ((v ?? null) !== (c.monthlyLimit ?? null)) changed.push({ c, v })
    }
    setBusy(true); setError(null)
    try {
      await api('/api/finance/budget', { method: 'PUT', json: { amount: all, currency } })
      for (const { c, v } of changed) {
        await api(`/api/finance/categories/${c.id}`, { method: 'PUT', json: { name: c.name, kind: c.kind, icon: c.icon, color: c.color, monthlyLimit: v, limitCurrency: v ? c.limitCurrency ?? primary : null } })
      }
      onClose(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  return (
    <Sheet open={open} onClose={onClose} title={t('finance.budget.title')}>
      <styled.div display="flex" flexDirection="column" gap="5">
        <Muted fontSize="13px">{t('finance.budget.help')}</Muted>
        <styled.div display="grid" gridTemplateColumns="1fr 110px" gap="3" alignItems="end">
          <Field label={t('finance.budget.total')} hint={t('finance.budget.totalHint')}><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t('finance.budget.none')} /></Field>
          <Field label={t('finance.currency')}>
            <NativeSelect value={currency} onChange={(e) => setCurrency((e.target as HTMLSelectElement).value)}>
              {CURRENCIES.filter((c) => c.kind === 'fiat').map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
            </NativeSelect>
          </Field>
        </styled.div>
        <div>
          <styled.p fontSize="13px" fontWeight="600" mb="2">{t('finance.budget.byCategory')}</styled.p>
          <styled.div display="flex" flexDirection="column" gap="2">
            {expense.map((c) => (
              <styled.label key={c.id} display="flex" alignItems="center" gap="3" minH="48px">
                <IconRing icon={iconFor(c.icon)} size={32} color={c.color} />
                <styled.span flex="1" fontSize="sm" truncate>{c.name}</styled.span>
                <Input inputMode="decimal" w="120px" textAlign="right" value={limits[c.id] ?? ''} onChange={(e) => setLimits({ ...limits, [c.id]: e.target.value })}
                  placeholder={t('finance.budget.none')} aria-label={t('finance.budget.limitFor', { name: c.name })} />
              </styled.label>
            ))}
          </styled.div>
        </div>
        {error && <Muted role="alert" color="negative">{error}</Muted>}
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
      </styled.div>
    </Sheet>
  )
}
