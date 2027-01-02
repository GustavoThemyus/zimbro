import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight, Check, Fire, ListChecks, TrendDown, TrendUp } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { smoothPath } from '../../components/charts/scale'
import { Card, CheckBall, EmptyState, IconRing, Muted, Skeleton } from '../../components/ui'
import { api } from '../../lib/api'
import type { FinReward, MonthCell, MonthHabit, RoutineCheck, RoutineMonth } from '../../lib/types'
import { useMedia } from '../../lib/useMedia'
import { habitIcon, useRefresh } from './common'
import { leadingBlanks, linePoints, weekSpans } from './gridMath'

const MIN_COL = 20 // desktop: narrowest day column before the grid scrolls; columns widen to fill the card
const NAME = 232 // desktop: habit column (name, streak, month bar, trend) when there is room
const NAME_MIN = 176 // it gives up width first, so the whole month fits without scrolling
const BAND = 64 // height of the day line

/** One habit on one day: check-green ball with a tick when done, dashed for a wildcard or an excused day, hollow when due. */
function Cell({ c, label, editable, onToggle, size = 20, today }: { c: MonthCell; label: string; editable: boolean; onToggle: () => void; size?: number; today?: boolean }) {
  const dot = (
    <span className="mcell" data-c={c} data-today={today || undefined} style={{ width: size, height: size }} aria-hidden>
      {c === 'DONE' && <Check size={Math.round(size * 0.6)} weight="bold" />}
    </span>
  )
  if (editable && c !== 'OFF') {
    return <button type="button" className="mcell-btn" aria-label={label} aria-pressed={c === 'DONE'} onClick={onToggle}>{dot}</button>
  }
  return <span role="img" aria-label={label} className="mcell-wrap">{dot}</span>
}

function Streak({ n }: { n: number }) {
  const { t } = useTranslation()
  if (n <= 0) return null
  const label = t('routine.grid.streak', { count: n })
  return <span className="streak-pill" role="img" aria-label={label} title={label}><Fire size={12} weight="fill" aria-hidden />{n}</span>
}

/** Month share as a thin bar with the number at its end. */
function MonthBar({ pct }: { pct: number | null }) {
  return (
    <styled.span display="flex" alignItems="center" gap="2" w="full">
      <span className="mbar" aria-hidden><span style={{ width: `${pct ?? 0}%` }} /></span>
      <styled.span fontSize="12px" fontWeight="600" fontVariantNumeric="tabular-nums" minW="34px" textAlign="right">{pct === null ? '–' : `${pct}%`}</styled.span>
    </styled.span>
  )
}

/** Change against the previous month, only when both months had something due. */
function Trend({ pct, prev }: { pct: number | null; prev: number | null }) {
  const { t } = useTranslation()
  if (pct === null || prev === null) return null
  const d = pct - prev
  const I = d >= 0 ? TrendUp : TrendDown
  return (
    <styled.span display="inline-flex" alignItems="center" gap="1" fontSize="11px" color="muted" whiteSpace="nowrap">
      <I size={13} weight="bold" aria-hidden style={{ color: d > 0 ? 'var(--check)' : d < 0 ? 'var(--colors-negative)' : 'currentColor' }} />
      {t('routine.grid.trend', { delta: `${d > 0 ? '+' : ''}${d}` })}
    </styled.span>
  )
}

export function MonthGrid({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const refresh = useRefresh()
  const wide = useMedia('(min-width: 768px)')
  const [month, setMonth] = useState<string | null>(null)
  const key = ['routine', 'month', month ?? 'now']
  const { data } = useQuery({ queryKey: key, queryFn: () => api<RoutineMonth>(`/api/routine/month${month ? `?month=${month}` : ''}`) })
  const scroller = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [boxW, setBoxW] = useState(0)

  const ready = !!data
  // the grid's own width, measured once it is on screen (not during the loading skeleton), so day columns can fill it
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ready, wide])

  // desktop: if the month does not fit, open scrolled to today
  useEffect(() => {
    const el = scroller.current
    if (!el || !data || !wide) return
    const i = data.days.findIndex((d) => d.day === data.today)
    if (i >= 0 && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, el.scrollWidth * (i / data.days.length) - el.clientWidth / 2)
  }, [data, wide, boxW])

  if (!data) return <Card><Skeleton h="320px" radius="12px" /></Card>

  const ym = data.month
  const n = data.days.length
  // the habit column shrinks first, then the day columns, so the month fits the card; only past that it scrolls
  const nameW = Math.max(NAME_MIN, Math.min(NAME, boxW - n * 26))
  const COL = Math.max(MIN_COL, Math.floor((boxW - nameW) / n))
  const dot = COL >= 26 ? 20 : 16
  const shift = (k: number) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  const isCurrent = ym === data.today.slice(0, 7)
  const todayIdx = data.days.findIndex((d) => d.day === data.today)
  const date = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString(i18n.language, o)
  const longTitle = date(`${ym}-15`, { month: 'long', year: 'numeric' })
  const title = longTitle.charAt(0).toUpperCase() + longTitle.slice(1)
  const cellLabel = (h: MonthHabit, i: number) => `${h.name}, ${date(data.days[i].day, { day: 'numeric', month: 'long' })}: ${t(`routine.grid.state.${h.cells[i]}`)}`
  const pcts = data.days.map((d) => d.pct)
  const known = pcts.filter((p): p is number => p !== null)
  const avg = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null

  const toggle = async (h: MonthHabit, i: number) => {
    const day = data.days[i].day
    const done = h.cells[i] === 'DONE'
    const before = qc.getQueryData<RoutineMonth>(key)
    if (before) qc.setQueryData<RoutineMonth>(key, { ...before, habits: before.habits.map((x) => x.id !== h.id ? x : { ...x, cells: x.cells.map((c, j) => j !== i ? c : done ? (day === data.today ? 'OPEN' : 'MISSED') : 'DONE') }) })
    try {
      const r = await api<RoutineCheck>(`/api/routine/habits/${h.id}/check`, { method: 'POST', json: { day, status: done ? 'NONE' : 'DONE' } })
      onReward(r.reward)
      void qc.invalidateQueries({ queryKey: ['water'] })
    } catch { if (before) qc.setQueryData(key, before) }
    void refresh()
  }

  /** The day line: one point per day that had something due, centred on that day's column. */
  const line = (w: number, hgt: number, cell: number) => {
    const pts = linePoints(pcts, cell, hgt)
    const idx = pcts.map((p, j) => (p === null ? -1 : j)).filter((j) => j >= 0)
    return (
      <svg width={w} height={hgt} role="img" aria-label={avg === null ? t('routine.grid.chartEmpty') : t('routine.grid.chartLabel', { avg })} style={{ display: 'block' }}>
        {[0, 50, 100].map((v) => { const y = 8 + (1 - v / 100) * (hgt - 16); return <line key={v} x1={0} x2={w} y1={y} y2={y} className="chart-grid" /> })}
        {pts.length > 1 && <path d={smoothPath(pts)} fill="none" stroke="var(--mod-routine)" strokeWidth="2" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px color-mix(in srgb, var(--mod-routine) 35%, transparent))' }} />}
        {pts.map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r={idx[k] === todayIdx ? 4 : 2.5} fill="var(--mod-routine)" stroke={idx[k] === todayIdx ? 'var(--canvas)' : 'none'} strokeWidth="2" />
        ))}
      </svg>
    )
  }

  const head = (
    <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="3">
      <styled.button type="button" aria-label={t('routine.grid.prev')} onClick={() => shift(-1)} className="icon-ghost" w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="pill" cursor="pointer">
        <CaretLeft size={20} weight="light" aria-hidden />
      </styled.button>
      <styled.div textAlign="center">
        <styled.h2 fontSize="15px" fontWeight="600" aria-live="polite">{title}</styled.h2>
        <Muted fontSize="12px">{avg === null ? t('routine.grid.chartEmpty') : t('routine.grid.avg', { avg })}</Muted>
      </styled.div>
      <styled.button type="button" aria-label={t('routine.grid.next')} onClick={() => shift(1)} disabled={isCurrent} className="icon-ghost" w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="pill" cursor="pointer" opacity={isCurrent ? 0.3 : 1}>
        <CaretRight size={20} weight="light" aria-hidden />
      </styled.button>
    </styled.div>
  )
  const legend = (
    <styled.div display="flex" flexWrap="wrap" gap="4" mt="3" fontSize="12px" color="muted" aria-hidden>
      {(['DONE', 'SKIP', 'MISSED', 'OFF'] as MonthCell[]).map((c) => (
        <styled.span key={c} display="inline-flex" alignItems="center" gap="1.5"><span className="mcell" data-c={c} style={{ width: 14, height: 14 }}>{c === 'DONE' && <Check size={9} weight="bold" />}</span>{t(`routine.grid.legend.${c}`)}</styled.span>
      ))}
    </styled.div>
  )

  if (data.habits.length === 0) return <Card>{head}<EmptyState icon={ListChecks}>{t('routine.habitsEmpty')}</EmptyState></Card>

  if (wide) {
    // habits are rows, days are columns, grouped by week; the day line runs through the middle, then the daily totals
    const weeks = weekSpans(data.days)
    return (
      <Card>
        {head}
        <div ref={box}><div ref={scroller} className="mgrid-scroll">
          <table className="mgrid" style={{ width: nameW + n * COL }}>
            <caption className="sr-only">{t('routine.grid.caption', { month: title })}</caption>
            <colgroup><col style={{ width: nameW }} />{data.days.map((d) => <col key={d.day} style={{ width: COL }} />)}</colgroup>
            <thead>
              <tr>
                <th scope="col" rowSpan={2} className="mgrid-name mgrid-corner"><Muted fontSize="12px">{t('routine.grid.habit')}</Muted></th>
                {weeks.map((w, k) => (
                  <th key={w.start} scope="colgroup" colSpan={w.len} className="mgrid-week">
                    <span className="mgrid-week-head">
                      <span>{w.len >= 3 ? t('routine.grid.week', { n: k + 1 }) : ''}</span>
                      {w.pct !== null && w.len >= 3 && <b>{w.pct}%</b>}
                    </span>
                    <span className="mbar mbar-thin" aria-hidden><span style={{ width: `${w.pct ?? 0}%` }} /></span>
                  </th>
                ))}
              </tr>
              <tr>
                {data.days.map((d) => (
                  <th key={d.day} scope="col" className="mgrid-day" data-today={d.day === data.today || undefined}>
                    <span className="mgrid-wd">{date(d.day, { weekday: 'narrow' })}</span>{Number(d.day.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.habits.map((h) => (
                <tr key={h.id} className="mgrid-habit">
                  <th scope="row" className="mgrid-name">
                    <styled.span display="flex" alignItems="center" gap="2" minW="0">
                      <IconRing icon={habitIcon(h.icon)} size={28} color={h.color} />
                      <styled.span truncate fontSize="13px" fontWeight="500" flex="1">{h.name}</styled.span>
                      <Streak n={h.streak} />
                    </styled.span>
                    <styled.span display="flex" flexDir="column" gap="1" mt="1.5" pl="36px">
                      <MonthBar pct={h.pct} />
                      <Trend pct={h.pct} prev={h.prevPct} />
                    </styled.span>
                  </th>
                  {h.cells.map((c, i) => (
                    <td key={i} data-today={i === todayIdx || undefined}>
                      <Cell c={c} size={dot} label={cellLabel(h, i)} editable={data.days[i].editable} onToggle={() => void toggle(h, i)} />
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="mgrid-band">
                <th scope="row" className="mgrid-name"><Muted fontSize="12px">{t('routine.grid.line')}</Muted></th>
                <td colSpan={n}>{line(n * COL, BAND, COL)}</td>
              </tr>
              <tr className="mgrid-total">
                <th scope="row" className="mgrid-name"><Muted fontSize="12px">{t('routine.grid.total')}</Muted></th>
                {data.days.map((d) => <td key={d.day} data-today={d.day === data.today || undefined}>{d.due ? `${d.met}` : ''}</td>)}
              </tr>
            </tbody>
          </table>
        </div></div>
        {legend}
      </Card>
    )
  }

  // phone: the month line on top, then one card per habit with a small calendar of the month beside its numbers
  const blanks = leadingBlanks(data.days[0].day)
  const weekdayNames = Array.from({ length: 7 }, (_, k) => new Date(2026, 10, 29 + k, 12).toLocaleDateString(i18n.language, { weekday: 'narrow' })) // 29 Nov 2026 is a Sunday
  return (
    // overflow-anchor: ticking a habit re-renders its card and Chrome's scroll anchoring would jump the page
    <styled.div display="flex" flexDir="column" gap="3" style={{ overflowAnchor: 'none' }}>
      <Card>
        {head}
        <div ref={box}>{boxW > 0 && line(boxW, 72, boxW / n)}</div>
      </Card>
      {data.habits.map((h) => {
        const todayCell = todayIdx >= 0 ? h.cells[todayIdx] : 'OFF'
        const canDoToday = isCurrent && todayCell !== 'OFF'
        const doneToday = todayCell === 'DONE'
        return (
          <Card key={h.id}>
            <styled.div display="grid" gridTemplateColumns="auto minmax(0, 1fr)" gap="4" alignItems="stretch">
              <div className="mcal" role="group" aria-label={t('routine.grid.calendar', { name: h.name })}>
                {weekdayNames.map((w, k) => <span key={`w${k}`} className="mcal-wd" aria-hidden>{w}</span>)}
                {Array.from({ length: blanks }, (_, k) => <span key={`b${k}`} aria-hidden />)}
                {h.cells.map((c, i) => (
                  <Cell key={i} c={c} size={18} today={i === todayIdx} label={cellLabel(h, i)} editable={data.days[i].editable} onToggle={() => void toggle(h, i)} />
                ))}
              </div>
              <styled.div display="flex" flexDir="column" gap="2" minW="0">
                <styled.div display="flex" alignItems="center" gap="2" minW="0">
                  <IconRing icon={habitIcon(h.icon)} size={28} color={h.color} />
                  <styled.span fontSize="14px" fontWeight="600" lineClamp="2">{h.name}</styled.span>
                </styled.div>
                <styled.div display="flex" alignItems="center" gap="2" flexWrap="wrap"><Streak n={h.streak} /><Trend pct={h.pct} prev={h.prevPct} /></styled.div>
                <styled.div mt="auto" display="flex" flexDir="column" gap="1">
                  <styled.span fontSize="12px" color="muted" fontVariantNumeric="tabular-nums">{t('routine.grid.metOf', { met: h.met, due: h.due })}</styled.span>
                  <MonthBar pct={h.pct} />
                </styled.div>
              </styled.div>
            </styled.div>
            {canDoToday && (
              <button type="button" onClick={() => void toggle(h, todayIdx)} aria-pressed={doneToday} className="mcal-today" data-done={doneToday || undefined}>
                <CheckBall checked={doneToday} size={20} />
                {doneToday ? t('routine.grid.doneToday') : t('routine.grid.markToday')}
              </button>
            )}
          </Card>
        )
      })}
      {legend}
    </styled.div>
  )
}
