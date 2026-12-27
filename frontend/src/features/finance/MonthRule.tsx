import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ApiError, api } from '../../lib/api'
import type { FinMonthRule, FinPeriod, MonthMode } from '../../lib/types'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from '@phosphor-icons/react'
import { Button, Field, Input, Muted, NativeSelect } from '../../components/ui'
import { periodLabel, shiftMonth, shortRange, useCards, useMonthRule } from './common'

const MODES: MonthMode[] = ['CALENDAR', 'CLOSING', 'DUE', 'CUSTOM']

/** Day N of a yyyy-MM month, or its last day when the month is shorter. */
function clamp(ym: string, day: number) {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${ym}-${String(Math.min(day, last)).padStart(2, '0')}`
}
const dayBefore = (iso: string) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() - 1); return d.toLocaleDateString('sv-SE') }

/** What the current month and the next two look like with a start day: the change starts next month, so this month keeps its start. */
function previewFor(current: FinPeriod, day: number): FinPeriod[] {
  const out: FinPeriod[] = []
  for (let i = 0; i < 3; i++) {
    const label = shiftMonth(current.label, i)
    const start = i === 0 ? current.start : clamp(label, day)
    out.push({ label, start, end: dayBefore(clamp(shiftMonth(label, 1), day)) })
  }
  return out
}

export function MonthRuleSection() {
  const rule = useMonthRule()
  if (!rule.data) return null
  return <MonthRuleForm rule={rule.data} />
}

function MonthRuleForm({ rule }: { rule: FinMonthRule }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const cards = useCards()
  const credit = (cards.data ?? []).filter((c) => c.kind === 'CREDIT' && !c.archived)
  const [mode, setMode] = useState<MonthMode>(rule.mode)
  const [day, setDay] = useState(rule.mode === 'CUSTOM' ? String(rule.day) : '5')
  const [cardId, setCardId] = useState(rule.cardId ?? credit[0]?.id ?? '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const card = credit.find((c) => c.id === cardId) ?? credit[0]
  const needsCard = mode === 'CLOSING' || mode === 'DUE'
  const d = mode === 'CALENDAR' ? 1 : mode === 'CUSTOM' ? Number(day) : mode === 'CLOSING' ? card?.closingDay ?? 0 : card?.dueDay ?? 0
  const valid = Number.isInteger(d) && d >= 1 && d <= 31 && (!needsCard || !!card)
  const preview = valid ? previewFor(rule.preview[0], d) : []
  const lng = i18n.language

  const save = async () => {
    if (!valid) return setMsg({ ok: false, text: needsCard ? t('finance.monthRule.noCredit') : t('finance.cards.dayRange') })
    try {
      await api('/api/finance/month-rule', { method: 'PUT', json: { mode, startDay: mode === 'CUSTOM' ? d : null, cardId: needsCard ? card!.id : null } })
      await qc.invalidateQueries({ queryKey: ['fin'] })
      setMsg({ ok: true, text: t('finance.monthRule.saved') })
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : t('auth.errors.network') }) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="5">
      <styled.div role="radiogroup" aria-label={t('finance.monthRule.title')} display="flex" flexDirection="column" gap="2">
        {MODES.map((m) => {
          const off = (m === 'CLOSING' || m === 'DUE') && credit.length === 0
          return (
            <styled.button key={m} type="button" role="radio" aria-checked={mode === m} disabled={off} onClick={() => { setMode(m); setMsg(null) }}
              className="edge-chip month-mode" data-active={mode === m || undefined} textAlign="left" p="3" borderRadius="control" bg="surface.panel" borderWidth="0" color="inherit" cursor={off ? 'default' : 'pointer'} opacity={off ? 0.5 : 1}>
              <styled.p fontSize="14px" fontWeight="600">{t(`finance.monthRule.modes.${m}`)}</styled.p>
              <Muted fontSize="12px">{off ? t('finance.monthRule.noCredit') : t(`finance.monthRule.modeHelp.${m}`)}</Muted>
            </styled.button>
          )
        })}
      </styled.div>
      {mode === 'CUSTOM' && (
        <Field label={t('finance.monthRule.day')}><Input inputMode="numeric" value={day} onChange={(e) => { setDay(e.target.value.replace(/\D/g, '').slice(0, 2)); setMsg(null) }} w="96px" /></Field>
      )}
      {needsCard && credit.length > 0 && (
        <Field label={t('finance.monthRule.card')}>
          <NativeSelect value={card?.id ?? ''} onChange={(e) => { setCardId((e.target as HTMLSelectElement).value); setMsg(null) }}>
            {credit.map((c) => <option key={c.id} value={c.id}>{c.name} · {t(mode === 'CLOSING' ? 'finance.cards.closingDay' : 'finance.cards.dueDay')} {mode === 'CLOSING' ? c.closingDay : c.dueDay}</option>)}
          </NativeSelect>
        </Field>
      )}
      {preview.length > 0 && (
        <div>
          <styled.p fontSize="13px" fontWeight="600" mb="2">{t('finance.monthRule.preview')}</styled.p>
          <styled.div display="flex" flexDirection="column" gap="1">
            {preview.map((p) => (
              <styled.div key={p.label} display="flex" justifyContent="space-between" gap="3" fontSize="13px">
                <span>{periodLabel(p, p.label, lng).title}</span>
                <Muted fontSize="13px" fontVariantNumeric="tabular-nums">{shortRange(p.start, p.end, lng)}</Muted>
              </styled.div>
            ))}
          </styled.div>
          <Muted fontSize="12px" mt="2">{t('finance.monthRule.note')}</Muted>
        </div>
      )}
      {msg && <Muted role={msg.ok ? 'status' : 'alert'} color={msg.ok ? 'positive' : 'negative'}>{msg.text}</Muted>}
      <Button variant="solid" alignSelf={{ md: 'flex-start' }} minW={{ md: '200px' }} onClick={save}>{t('finance.monthRule.save')}</Button>
    </styled.div>
  )
}

/** A quiet line under the finance summary: the month's dates and a way to change how months are cut. */
export function MonthLine({ period }: { period: FinPeriod }) {
  const { t, i18n } = useTranslation()
  const l = periodLabel(period, period.label, i18n.language)
  return (
    <styled.p fontSize="12px" color="muted">
      {l.range ? t('finance.monthRule.current', { range: l.range }) : l.title}
      {' · '}<Link to="/mais/mes-financeiro" className="nav-hint" style={{ display: 'inline-flex', minHeight: 0, padding: 0 }}>{t('finance.monthRule.change')}<ArrowUpRight size={14} weight="bold" aria-hidden /></Link>
    </styled.p>
  )
}

