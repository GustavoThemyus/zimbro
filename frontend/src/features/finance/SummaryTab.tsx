import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownLeft, ArrowUpRight, CaretLeft, ChartDonut, Eye, EyeSlash, Fire, PencilSimple, Plus, Tag, Target } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { NavHint } from '../../components/NavHint'
import { MonthLine } from './MonthRule'
import { TwoCol } from '../../components/layout/TwoCol'
import { FinanceTrendCard } from '../stats/StatCards'
import { useConfirm } from '../../components/ui/Confirm'
import { BalanceSkeleton } from '../../components/skeletons'
import { ApiError, api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import { CURRENCIES, type EntryKind, type FinCategory } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, EmptyState, Eyebrow, Field, IconRing, Input, Muted, NativeSelect, ProgressBar, Segmented, Sheet } from '../../components/ui'
import { CATEGORY_ICONS, CATEGORY_COLORS, iconFor, parseMoney, useCategories, useRefresh, useSummary } from './common'
import { CountMoney } from '../../lib/CountMoney'
import { Donut } from './Donut'
import { BudgetSheet } from './BudgetSheet'
import { SliceSheet, type SliceRef } from './SliceSheet'
import { AiInsightCard } from '../ai/ai'

function CategoryForm({ cat, primary, onDone, onBack }: { cat: FinCategory | null; primary: string; onDone: () => void; onBack: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const refresh = useRefresh()
  const [name, setName] = useState(cat?.name ?? '')
  const [kind, setKind] = useState<EntryKind>(cat?.kind ?? 'EXPENSE')
  const [icon, setIcon] = useState(cat?.icon ?? 'tag')
  const [color, setColor] = useState(cat?.color ?? CATEGORY_COLORS[0])
  const [limit, setLimit] = useState(cat?.monthlyLimit ? String(cat.monthlyLimit) : '')
  const [limitCur, setLimitCur] = useState(cat?.limitCurrency ?? primary)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const lim = limit.trim() ? parseMoney(limit) : null
    if (!name.trim()) return setError(t('finance.nameRequired'))
    if (limit.trim() && (lim === null || lim <= 0)) return setError(t('finance.invalidAmount'))
    setBusy(true); setError(null)
    try {
      const body = { name: name.trim(), kind, icon, color, monthlyLimit: kind === 'EXPENSE' ? lim : null, limitCurrency: kind === 'EXPENSE' && lim ? limitCur : null }
      await api(cat ? `/api/finance/categories/${cat.id}` : '/api/finance/categories', { method: cat ? 'PUT' : 'POST', json: body })
      onDone(); void refresh()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }
  const remove = async () => {
    if (!cat || !(await confirm(t('finance.deleteConfirm')))) return
    await api(`/api/finance/categories/${cat.id}`, { method: 'DELETE' }); onDone(); void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <styled.div><Button variant="outline" borderRadius="pill" icon={<CaretLeft size={20} weight="light" aria-hidden />} onClick={onBack}>{t('finance.categories')}</Button></styled.div>
      <Field label={t('finance.categoryName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></Field>
      <Segmented<EntryKind> label={t('finance.kindExpense')} value={kind} onChange={setKind}
        options={[{ value: 'EXPENSE', label: t('finance.kindExpense') }, { value: 'INCOME', label: t('finance.kindIncome') }]} />
      <Field label={t('finance.icon')} group>
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {Object.keys(CATEGORY_ICONS).map((k) => {
            const I = CATEGORY_ICONS[k]
            return (
              <styled.button key={k} type="button" aria-label={t(`icons.${k}`, { defaultValue: k })} aria-pressed={icon === k} onClick={() => setIcon(k)} className="edge-chip" w="44px" h="44px" borderRadius="control" borderWidth="0"
                display="inline-flex" alignItems="center" justifyContent="center" cursor="pointer" bg={icon === k ? 'surface.panel' : 'transparent'} color={icon === k ? 'gray.default' : 'muted'}>
                <I size={24} weight="light" aria-hidden style={{ color: icon === k ? color : undefined }} />
              </styled.button>
            )
          })}
        </styled.div>
      </Field>
      <Field group label={t('finance.color')}>
        <styled.div role="radiogroup" aria-label={t('finance.color')} display="flex" flexWrap="wrap" gap="3">
          {CATEGORY_COLORS.map((c) => (
            <styled.button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} w="32px" h="32px" borderRadius="pill" cursor="pointer" borderWidth="0"
              style={{ background: c, boxShadow: color === c ? '0 0 0 2px var(--canvas), 0 0 0 4px ' + c : 'none' }} />
          ))}
        </styled.div>
      </Field>
      {kind === 'EXPENSE' && (
        <styled.div display="grid" gridTemplateColumns="2fr 1fr" gap="3">
          <Field label={t('finance.limit')}><Input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0,00" /></Field>
          <Field label={t('finance.limitCurrency')}>
            <NativeSelect value={limitCur} onChange={(e) => setLimitCur((e.target as HTMLSelectElement).value)}>
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
            </NativeSelect>
          </Field>
        </styled.div>
      )}
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save} disabled={busy}>{t('finance.save')}</Button>
        {cat && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

function CategoriesSheet({ open, onClose, primary }: { open: boolean; onClose: () => void; primary: string }) {
  const { t } = useTranslation()
  const cats = useCategories()
  const [editing, setEditing] = useState<FinCategory | 'new' | null>(null)
  return (
    <Sheet open={open} onClose={() => { setEditing(null); onClose() }} title={editing ? (editing === 'new' ? t('finance.newCategory') : t('finance.editCategory')) : t('finance.categories')}>
      {editing ? (
        <CategoryForm cat={editing === 'new' ? null : editing} primary={primary} onDone={() => setEditing(null)} onBack={() => setEditing(null)} />
      ) : (
        <styled.div display="flex" flexDirection="column" gap="2">
          {(cats.data ?? []).map((c) => {
            const I = iconFor(c.icon)
            return (
              <styled.button key={c.id} type="button" onClick={() => setEditing(c)} className="edge-row" display="flex" alignItems="center" gap="3" minH="52px" px="2" borderRadius="control" bg="transparent" borderWidth="0" cursor="pointer" color="gray.12" textAlign="left">
                <IconRing icon={I} size={36} color={c.color} />
                <styled.span flex="1" fontSize="sm">{c.name}</styled.span>
                <styled.span fontSize="12px" color="muted">{c.kind === 'EXPENSE' ? t('finance.kindExpense') : t('finance.kindIncome')}</styled.span>
                <PencilSimple size={20} weight="light" aria-hidden />
              </styled.button>
            )
          })}
          <Button mt="2" variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('finance.newCategory')}</Button>
        </styled.div>
      )}
    </Sheet>
  )
}

export function SummaryTab() {
  const { t, i18n } = useTranslation()
  const { data } = useSummary()
  const [hidden, toggle] = useHideValues()
  const [catOpen, setCatOpen] = useState(false)
  const [budgetOpen, setBudgetOpen] = useState(false)
  const [slice, setSlice] = useState<{ ref: SliceRef; kind: EntryKind } | null>(null)
  const cats = useCategories()
  if (!data) return <BalanceSkeleton />
  const loc = i18n.language
  return (
    <>
    <TwoCol main={<>
      <Card hero="finance">
        <styled.div display="flex" justifyContent="space-between" alignItems="center" gap="3">
          <styled.p fontSize="13px" color="muted">{t('finance.totalBalance')}</styled.p>
          <styled.div display="flex" alignItems="center" gap="2">
            <Badge tone={data.streak > 0 ? 'positive' : 'muted'} pulse={data.streak > 0}><Fire size={16} weight="light" aria-hidden />{t('finance.days', { n: data.streak })}</Badge>
            <styled.button type="button" onClick={toggle} aria-label={hidden ? t('home.showValues') : t('home.hideValues')} bg="transparent" borderWidth="0" cursor="pointer" color="muted" w="44px" h="44px" display="grid" placeItems="center" mr="-2">
              {hidden ? <EyeSlash size={20} weight="light" aria-hidden /> : <Eye size={20} weight="light" aria-hidden />}
            </styled.button>
          </styled.div>
        </styled.div>
        <styled.p mt="1" fontFamily="display" fontSize={{ base: '36px', md: '44px' }} lineHeight="1.05" letterSpacing="0.005em" color="gray.default" fontVariantNumeric="tabular-nums"><CountMoney value={data.totalBalance} currency={data.primaryCurrency} locale={loc} hidden={hidden} /></styled.p>
        <styled.div mt="5" pt="4" borderTopWidth="1px" borderStyle="dashed" borderColor="hairlineStrong" display="grid" gridTemplateColumns="1fr 1fr" gap="4">
          <div>
            <styled.p fontSize="13px" color="muted" display="inline-flex" alignItems="center" gap="1.5"><ArrowDownLeft size={16} weight="light" aria-hidden style={{ color: 'var(--colors-positive)' }} />{t('finance.income')}</styled.p>
            <styled.p mt="1" fontSize="lg" fontWeight="600" color="positive" fontVariantNumeric="tabular-nums"><CountMoney value={data.monthIncome} currency={data.primaryCurrency} locale={loc} hidden={hidden} /></styled.p>
          </div>
          <div>
            <styled.p fontSize="13px" color="muted" display="inline-flex" alignItems="center" gap="1.5"><ArrowUpRight size={16} weight="light" aria-hidden style={{ color: 'var(--colors-negative)' }} />{t('finance.expense')}</styled.p>
            <styled.p mt="1" fontSize="lg" fontWeight="600" color="gray.default" fontVariantNumeric="tabular-nums"><CountMoney value={data.monthExpense} currency={data.primaryCurrency} locale={loc} hidden={hidden} /></styled.p>
          </div>
        </styled.div>
        <styled.div mt="3" display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
          {data.period ? <MonthLine period={data.period} /> : <span />}
          <NavHint to="/financeiro?aba=contas">{t('hints.accounts')}</NavHint>
        </styled.div>
        {data.ratesMissing && <Muted mt="4" fontSize="13px">{t('finance.ratesMissing')}</Muted>}
      </Card>

      <Card>
        <Eyebrow dash mb="4">{t('finance.spendingByCategory')}</Eyebrow>
        {data.spending.length === 0 ? <EmptyState icon={ChartDonut}>{t('finance.spendingEmpty')}</EmptyState> : (
          <Donut slices={data.spending.map((s) => ({ key: s.categoryId ?? 'none', label: s.name || t('finance.noCategory'), color: s.color, value: s.amount }))}
            total={hidden ? '••••' : formatMoney(data.monthExpense, data.primaryCurrency, loc)} format={(v) => (hidden ? '••••' : formatMoney(v, data.primaryCurrency, loc))}
            onSelect={(s) => setSlice({ ref: { categoryId: s.key === 'none' ? null : s.key, label: s.label, color: s.color, value: s.value }, kind: 'EXPENSE' })} />
        )}
        <styled.div mt="3" display="flex"><NavHint to="/financeiro?aba=extrato">{t('hints.entries')}</NavHint></styled.div>
      </Card>

      <Card>
        <Eyebrow dash mb="4">{t('finance.incomeByCategory')}</Eyebrow>
        {(data.earning ?? []).length === 0 ? <EmptyState icon={ChartDonut}>{t('finance.incomeEmpty')}</EmptyState> : (
          <Donut slices={data.earning.map((s) => ({ key: s.categoryId ?? 'none', label: s.name || t('finance.noCategory'), color: s.color, value: s.amount }))}
            total={hidden ? '••••' : formatMoney(data.monthIncome, data.primaryCurrency, loc)} format={(v) => (hidden ? '••••' : formatMoney(v, data.primaryCurrency, loc))}
            onSelect={(s) => setSlice({ ref: { categoryId: s.key === 'none' ? null : s.key, label: s.label, color: s.color, value: s.value }, kind: 'INCOME' })} />
        )}
      </Card>
    </>} aside={<>
      <FinanceTrendCard currency={data.primaryCurrency} />
      <AiInsightCard module="FINANCE" />
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="4">
          <Eyebrow dash>{t('finance.budgets')}</Eyebrow>
          <styled.div display="flex" gap="1" flexShrink="0">
            <Button size="sm" variant="ghost" icon={<Tag size={20} weight="light" aria-hidden />} onClick={() => setCatOpen(true)}>{t('finance.categories')}</Button>
            <Button size="sm" variant="outline" icon={<PencilSimple size={20} weight="light" aria-hidden />} onClick={() => setBudgetOpen(true)}>{t('finance.budget.edit')}</Button>
          </styled.div>
        </styled.div>
        {data.budget && (() => {
          const b = data.budget
          const ratio = b.spent / b.limit
          const tone = ratio >= 1 ? 'negative' : ratio >= 0.8 ? 'warning' : 'positive'
          const left = b.limit - b.spent
          return (
            <styled.div mb={data.budgets.length ? '5' : '0'} pb={data.budgets.length ? '5' : '0'} borderBottomWidth={data.budgets.length ? '1px' : '0'} borderColor="hairline">
              <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3" mb="2">
                <styled.span fontSize="sm" fontWeight="600">{t('finance.budget.whole')}</styled.span>
                <styled.span fontSize="13px" color={tone === 'positive' ? 'muted' : tone}>{mask(hidden, `${formatMoney(Math.abs(left), b.currency, loc)} ${left < 0 ? t('finance.over') : t('finance.left')}`)}</styled.span>
              </styled.div>
              <ProgressBar label={t('finance.budget.whole')} tone={tone} value={Math.min(100, ratio * 100)} />
              <Muted mt="1" fontSize="12px">{mask(hidden, `${formatMoney(b.spent, b.currency, loc)} ${t('finance.of')} ${formatMoney(b.limit, b.currency, loc)}`)}</Muted>
            </styled.div>
          )
        })()}
        {data.budgets.length === 0 ? (!data.budget && <EmptyState icon={Target}>{t('finance.budgetsEmpty')}</EmptyState>) : (
          <styled.div display="flex" flexDirection="column" gap="5">
            {data.budgets.map((b) => {
              const I = iconFor(b.icon)
              const left = b.limit - b.spent
              const ratio = b.spent / b.limit
              // half the budget turns yellow; from 90% (and over the limit) it's red
              const tone = ratio >= 0.9 ? 'negative' : ratio >= 0.5 ? 'warning' : 'positive'
              const color = cats.data?.find((c) => c.id === b.categoryId)?.color
              return (
                <div key={b.categoryId}>
                  <styled.div display="flex" alignItems="center" gap="3" mb="2">
                    <IconRing icon={I} size={36} color={color} />
                    <styled.span flex="1" fontSize="sm">{b.name}</styled.span>
                    <styled.span fontSize="13px" color={tone === 'positive' ? 'muted' : tone}>
                      {mask(hidden, `${formatMoney(Math.abs(left), b.currency, loc)} ${left < 0 ? t('finance.over') : t('finance.left')}`)}
                    </styled.span>
                  </styled.div>
                  <ProgressBar label={b.name} tone={tone} value={Math.min(100, ratio * 100)} />
                  <Muted mt="1" fontSize="12px">{mask(hidden, `${formatMoney(b.spent, b.currency, loc)} ${t('finance.of')} ${formatMoney(b.limit, b.currency, loc)}`)}</Muted>
                </div>
              )
            })}
          </styled.div>
        )}
      </Card>
    </>} />
      <SliceSheet slice={slice?.ref ?? null} kind={slice?.kind ?? 'EXPENSE'} month={data.month} currency={data.primaryCurrency} onClose={() => setSlice(null)} />
      {budgetOpen && <BudgetSheet open onClose={() => setBudgetOpen(false)} total={data.budget} primary={data.primaryCurrency} categories={cats.data ?? []} />}
      <CategoriesSheet open={catOpen} onClose={() => setCatOpen(false)} primary={data.primaryCurrency} />
    </>
  )
}
