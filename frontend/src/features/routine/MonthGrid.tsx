import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { smoothPath } from '../../components/charts/scale'
import { Card, IconRing, Muted, Skeleton } from '../../components/ui'
import { api } from '../../lib/api'
import type { FinReward, MonthCell, MonthHabit, RoutineCheck, RoutineMonth } from '../../lib/types'
import { useMedia } from '../../lib/useMedia'
import { habitIcon, useRefresh } from './common'
import { linePoints } from './gridMath'

const MIN_COL = 26 // desktop: narrowest day column; columns widen to fill the card
const NAME = 176 // desktop: habit name column
const ROW = 40 // phone: height of a day row
const BAND = 64 // the chart strip: height on desktop, width on the phone

/** One habit on one day: a filled check-green ball when done, dashed for a wildcard or an excused day, hollow when due. */
function Cell({ c, label, editable, onToggle, size = 20 }: { c: MonthCell; label: string; editable: boolean; onToggle: () => void; size?: number }) {
  const dot = <span className="mcell" data-c={c} style={{ width: size, height: size }} aria-hidden />
  if (editable && c !== 'OFF') {
    return (
      <button type="button" className="mcell-btn" aria-label={label} aria-pressed={c === 'DONE'} onClick={onToggle}>{dot}</button>
    )
  }
  return <span role="img" aria-label={label} className="mcell-wrap">{dot}</span>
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

  // open at today: on the phone the days run down, on the desktop across
  useEffect(() => {
    const el = scroller.current
    if (!el || !data) return
    const i = data.days.findIndex((d) => d.day === data.today)
    if (i < 0) return
    if (wide) el.scrollLeft = Math.max(0, i * MIN_COL - el.clientWidth / 2)
    else {
      // scroll only the grid, never the page
      const row = el.querySelector<HTMLElement>(`[data-day="${data.today}"]`)
      if (row) el.scrollTop = Math.max(0, row.offsetTop - el.clientHeight / 2 + row.offsetHeight / 2)
    }
  }, [data, wide])

  if (!data) return <Card><Skeleton h="320px" radius="12px" /></Card>

  const ym = data.month
  const COL = Math.max(MIN_COL, Math.floor((boxW - NAME) / data.days.length))
  const shift = (n: number) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`) }
  const isCurrent = ym === data.today.slice(0, 7)
  const date = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString(i18n.language, o)
  const longTitle = date(`${ym}-15`, { month: 'long', year: 'numeric' })
  const title = longTitle.charAt(0).toUpperCase() + longTitle.slice(1)
  const stateLabel = (c: MonthCell) => t(`routine.grid.state.${c}`)
  const cellLabel = (h: MonthHabit, i: number) => `${h.name}, ${date(data.days[i].day, { day: 'numeric', month: 'long' })}: ${stateLabel(h.cells[i])}`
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
    } catch { if (before) qc.setQueryData(key, before) }
    void refresh()
  }

  const line = (w: number, hgt: number, vertical: boolean) => {
    const cell = vertical ? ROW : COL
    // drawn along the day axis, then turned a quarter on the phone so the curve never loops back on itself
    const pts = linePoints(pcts, cell, vertical ? w : hgt)
    const todayIdx = data.days.findIndex((d) => d.day === data.today)
    return (
      <svg width={w} height={hgt} role="img" aria-label={avg === null ? t('routine.grid.chartEmpty') : t('routine.grid.chartLabel', { avg })} className="mgrid-chart">
        {vertical
          ? [0, 50, 100].map((v) => { const x = w - (8 + (1 - v / 100) * (w - 16)); return <line key={v} x1={x} x2={x} y1={0} y2={hgt} className="chart-grid" /> })
          : [0, 50, 100].map((v) => { const y = 8 + (1 - v / 100) * (hgt - 16); return <line key={v} x1={0} x2={w} y1={y} y2={y} className="chart-grid" /> })}
        <g transform={vertical ? `matrix(0,1,-1,0,${w},0)` : undefined}>
        {pts.length > 1 && <path d={smoothPath(pts)} fill="none" stroke="var(--mod-routine)" strokeWidth="2" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px color-mix(in srgb, var(--mod-routine) 35%, transparent))' }} />}
        {pts.map(([x, y], k) => {
          const i = pcts.map((p, j) => (p === null ? -1 : j)).filter((j) => j >= 0)[k]
          return <circle key={k} cx={x} cy={y} r={i === todayIdx ? 4 : 2.5} fill="var(--mod-routine)" stroke={i === todayIdx ? 'var(--canvas)' : 'none'} strokeWidth="2" />
        })}
        </g>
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
        <styled.span key={c} display="inline-flex" alignItems="center" gap="1.5"><span className="mcell" data-c={c} style={{ width: 12, height: 12 }} />{t(`routine.grid.legend.${c}`)}</styled.span>
      ))}
    </styled.div>
  )

  if (data.habits.length === 0) return <Card>{head}<Muted fontSize="13px">{t('routine.habitsEmpty')}</Muted></Card>

  if (wide) {
    // habits are rows, days are columns; the line runs through the middle, aligned to the columns, then the daily totals
    const n = data.days.length
    return (
      <Card>
        {head}
        <div ref={box}><div ref={scroller} className="mgrid-scroll">
          <table className="mgrid" style={{ width: NAME + data.days.length * COL }}>
            <caption className="sr-only">{t('routine.grid.caption', { month: title })}</caption>
            <colgroup><col style={{ width: NAME }} />{data.days.map((d) => <col key={d.day} style={{ width: COL }} />)}</colgroup>
            <thead>
              <tr>
                <th scope="col" className="mgrid-name"><span className="sr-only">{t('routine.grid.habit')}</span></th>
                {data.days.map((d) => (
                  <th key={d.day} scope="col" className="mgrid-day" data-today={d.day === data.today || undefined}>
                    <span className="mgrid-wd">{date(d.day, { weekday: 'narrow' })}</span>{Number(d.day.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.habits.map((h) => (
                <tr key={h.id}>
                  <th scope="row" className="mgrid-name">
                    <styled.span display="flex" alignItems="center" gap="2" minW="0"><IconRing icon={habitIcon(h.icon)} size={28} color={h.color} /><styled.span truncate fontSize="13px" fontWeight="500">{h.name}</styled.span></styled.span>
                  </th>
                  {h.cells.map((c, i) => (
                    <td key={i} data-today={data.days[i].day === data.today || undefined}>
                      <Cell c={c} label={cellLabel(h, i)} editable={data.days[i].editable} onToggle={() => void toggle(h, i)} />
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="mgrid-band">
                <th scope="row" className="mgrid-name"><Muted fontSize="12px">{t('routine.grid.line')}</Muted></th>
                <td colSpan={n}>{line(n * COL, BAND, false)}</td>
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

  // phone: axes swap. Days are rows, habits are columns; the line becomes a column between the habits and the totals.
  const n = data.days.length
  return (
    <Card>
      {head}
      <div ref={scroller} className="mgrid-scroll mgrid-tall">
        <table className="mgrid mgrid-v">
          <caption className="sr-only">{t('routine.grid.caption', { month: title })}</caption>
          <thead>
            <tr>
              <th scope="col" className="mgrid-dayhead"><span className="sr-only">{t('routine.grid.day')}</span></th>
              {data.habits.map((h) => (
                <th key={h.id} scope="col" aria-label={h.name} title={h.name}><IconRing icon={habitIcon(h.icon)} size={28} color={h.color} /></th>
              ))}
              <th scope="col" className="mgrid-bandhead"><Muted fontSize="11px">{t('routine.grid.lineShort')}</Muted></th>
              <th scope="col"><Muted fontSize="11px">{t('routine.grid.totalShort')}</Muted></th>
            </tr>
          </thead>
          <tbody>
            {data.days.map((d, i) => (
              <tr key={d.day} data-day={d.day} data-today={d.day === data.today || undefined} style={{ height: ROW }}>
                <th scope="row" className="mgrid-dayhead"><span className="mgrid-wd">{date(d.day, { weekday: 'narrow' })}</span>{Number(d.day.slice(8))}</th>
                {data.habits.map((h) => (
                  <td key={h.id}><Cell c={h.cells[i]} label={cellLabel(h, i)} editable={d.editable} onToggle={() => void toggle(h, i)} size={22} /></td>
                ))}
                {i === 0 && <td rowSpan={n} className="mgrid-bandcell">{line(BAND, n * ROW, true)}</td>}
                <td className="mgrid-totalcell">{d.due ? d.met : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {legend}
    </Card>
  )
}
