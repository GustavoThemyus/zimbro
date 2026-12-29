import { ArrowCounterClockwise, Drop, Plus, Target } from '@phosphor-icons/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Button, Card, Chip, EditButton, Eyebrow, Field, Input, Muted, Sheet } from '../../components/ui'
import { api } from '../../lib/api'
import { optimistic, tempId } from '../../lib/optimistic'
import { feedback } from '../progression/feedback'

/** habitId: logged by marking a habit linked to water (undone by unmarking it, not here) */
interface WaterEntry { id: string; ml: number; at: string; habitId?: string | null }
export interface WaterState { day: string; goalMl: number; totalMl: number; reached: boolean; streak: number; entries: WaterEntry[] }
const KEY = ['water']
const GOALS = [1000, 1500, 2000, 2500, 3000, 3500, 4000]
const QUICK = [250, 500]

/** Litres for people: 1,25 L / 750 ml. */
function useAmount() {
  const { i18n } = useTranslation()
  return (ml: number) => ml >= 1000 || ml === 0
    ? `${(ml / 1000).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} L`
    : `${ml} ml`
}

/** The drop: water rises inside it with a moving wave; full, it glows and ripples. */
function WaterDrop({ level, celebrating }: { level: number; celebrating: boolean }) {
  const id = useId().replace(/:/g, '')
  const [shown, setShown] = useState(0)
  // start empty and rise to the level, so opening the screen fills it
  useEffect(() => { const r = requestAnimationFrame(() => setShown(level)); return () => cancelAnimationFrame(r) }, [level])
  const drop = 'M50 4 C50 4 12 52 12 78 a38 38 0 0 0 76 0 C88 52 50 4 50 4 Z'
  const y = 118 - shown * 114
  return (
    <div className="water-drop" data-full={level >= 1 || undefined} data-celebrate={celebrating || undefined} aria-hidden>
      <svg viewBox="0 0 100 120" width="100%" height="100%">
        <defs>
          <clipPath id={`d${id}`}><path d={drop} /></clipPath>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7cc4ff" /><stop offset="1" stopColor="#2f7fe0" />
          </linearGradient>
        </defs>
        <path d={drop} className="water-shell" />
        <g clipPath={`url(#d${id})`}>
          <g className="water-level" style={{ transform: `translateY(${y}px)` }}>
            <path className="water-wave water-wave-back" d="M-100 6 Q-75 0 -50 6 T0 6 T50 6 T100 6 T150 6 T200 6 V140 H-100 Z" fill="#5aa9f0" opacity=".5" />
            <path className="water-wave" d="M-100 6 Q-75 12 -50 6 T0 6 T50 6 T100 6 T150 6 T200 6 V140 H-100 Z" fill={`url(#g${id})`} />
          </g>
          <ellipse cx="34" cy="60" rx="6" ry="14" fill="#fff" opacity=".18" />
        </g>
        <path d={drop} className="water-rim" />
      </svg>
      {celebrating && (
        <>
          <span className="water-ring" /><span className="water-ring water-ring-2" />
          {Array.from({ length: 10 }, (_, i) => <span key={i} className="water-splash" style={{ '--a': `${i * 36}deg`, '--d': `${i % 2 ? 46 : 60}px` } as React.CSSProperties} />)}
        </>
      )}
    </div>
  )
}

export function WaterCard() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const amount = useAmount()
  const { data } = useQuery({ queryKey: KEY, queryFn: () => api<WaterState>('/api/water') })
  const [celebrating, setCelebrating] = useState(false)
  const [goalOpen, setGoalOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const [goalInput, setGoalInput] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const celebrate = () => {
    setCelebrating(false)
    requestAnimationFrame(() => setCelebrating(true))
    feedback('water')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCelebrating(false), 2200)
  }
  const after = (s: WaterState, total: number, goal: number) => ({ ...s, totalMl: total, goalMl: goal, reached: total >= goal })

  const add = async (ml: number) => {
    if (!data || ml <= 0) return
    const total = data.totalMl + ml
    if (!data.reached && total >= data.goalMl) celebrate()
    const entry: WaterEntry = { id: tempId(), ml, at: new Date().toISOString() }
    await optimistic(qc, [{ key: KEY, apply: (o) => { const s = o as WaterState; return { ...after(s, s.totalMl + ml, s.goalMl), entries: [...s.entries, entry] } } }],
      () => api('/api/water', { method: 'POST', json: { ml } }))
    void qc.invalidateQueries({ queryKey: KEY }); void qc.invalidateQueries({ queryKey: ['gamification'] })
  }
  const undo = async () => {
    const last = data?.entries.filter((e) => !e.habitId).at(-1)
    if (!last || last.id.startsWith('tmp-')) return
    await optimistic(qc, [{ key: KEY, apply: (o) => { const s = o as WaterState; return { ...after(s, s.totalMl - last.ml, s.goalMl), entries: s.entries.filter((e) => e.id !== last.id) } } }],
      () => api(`/api/water/${last.id}`, { method: 'DELETE' }))
    void qc.invalidateQueries({ queryKey: KEY }); void qc.invalidateQueries({ queryKey: ['gamification'] })
  }
  const setGoal = async (ml: number) => {
    if (!data || ml < 250 || ml > 8000) return
    setGoalOpen(false)
    if (!data.reached && data.totalMl >= ml && data.totalMl > 0) celebrate()
    await optimistic(qc, [{ key: KEY, apply: (o) => { const s = o as WaterState; return after(s, s.totalMl, ml) } }],
      () => api('/api/water/goal', { method: 'PUT', json: { ml } }))
    void qc.invalidateQueries({ queryKey: KEY }); void qc.invalidateQueries({ queryKey: ['gamification'] })
  }

  if (!data) return null
  const level = data.goalMl > 0 ? Math.min(1, data.totalMl / data.goalMl) : 0
  const left = Math.max(0, data.goalMl - data.totalMl)
  return (
    <Card className="water-card">
      {/* head: the name and the day's goal across the top */}
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2">
        <Eyebrow dash>{t('water.title')}</Eyebrow>
        <styled.span display="inline-flex" alignItems="center" gap="1" fontSize="13px" color="muted">
          <Target size={16} weight="light" aria-hidden />{t('water.goal', { amount: amount(data.goalMl) })}
          <EditButton size={36} label={t('water.goalEdit')} onClick={() => { setGoalInput(String(data.goalMl / 1000).replace('.', ',')); setGoalOpen(true) }} />
        </styled.span>
      </styled.div>

      {/* middle: the drop beside where the day stands */}
      <styled.div display="flex" alignItems="center" gap={{ base: '4', md: '6' }}>
        <styled.div flexShrink="0" w={{ base: '76px', md: '96px' }} h={{ base: '91px', md: '115px' }}>
          <WaterDrop level={level} celebrating={celebrating} />
        </styled.div>
        <styled.div flex="1" minW="0" display="flex" flexDirection="column" gap="1.5">
          <styled.p fontSize={{ base: '30px', md: '38px' }} fontWeight="600" lineHeight="1" letterSpacing="-0.02em" fontVariantNumeric="tabular-nums" aria-live="polite">
            {amount(data.totalMl)} <styled.span fontSize="15px" fontWeight="400" letterSpacing="0" color="muted">{t('water.of', { amount: amount(data.goalMl) })}</styled.span>
          </styled.p>
          <Muted fontSize="13px" className={data.reached ? 'water-done' : undefined}>
            {data.reached ? t('water.reached') : t('water.left', { amount: amount(left) })}
            {data.streak > 1 ? ` · ${t('water.streak', { count: data.streak })}` : ''}
          </Muted>
        </styled.div>
      </styled.div>

      <DayRuler entries={data.entries} amount={amount} undo={data.entries.some((e) => !e.habitId) ? (
        <Button size="sm" variant="ghost" flexShrink="0" icon={<ArrowCounterClockwise size={16} weight="light" aria-hidden />} onClick={() => void undo()}
          aria-label={t('water.undoLabel', { amount: amount(data.entries.filter((e) => !e.habitId).at(-1)!.ml) })}>{t('water.undo')}</Button>
      ) : null} />

      {/* foot: the log buttons, anchored at the bottom */}
      <styled.div className="water-actions" display="flex" flexWrap="wrap" alignItems="center" gap="2">
        {QUICK.map((ml) => (
          <Button key={ml} size="sm" variant="outline" icon={<Drop size={16} weight="fill" aria-hidden style={{ color: '#4a9be0' }} />} onClick={() => void add(ml)}>+{amount(ml)}</Button>
        ))}
        <Button size="sm" variant="outline" icon={<Plus size={16} weight="light" aria-hidden />} onClick={() => { setCustom(''); setCustomOpen(true) }}>{t('water.other')}</Button>
      </styled.div>
      {celebrating && <p className="water-burst-text" role="status">{t('water.done')}</p>}

      <Sheet open={goalOpen} onClose={() => setGoalOpen(false)} title={t('water.goalTitle')}>
        <styled.div display="flex" flexDirection="column" gap="4">
          <Muted fontSize="13px">{t('water.goalHelp')}</Muted>
          <styled.div display="flex" flexWrap="wrap" gap="2">
            {GOALS.map((ml) => <Chip key={ml} mark="radio" active={data.goalMl === ml} onClick={() => void setGoal(ml)}>{amount(ml)}</Chip>)}
          </styled.div>
          <Field label={t('water.goalCustom')}>
            <Input inputMode="decimal" value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder="2,5" />
          </Field>
          <Button variant="solid" onClick={() => { const v = Number(goalInput.replace(',', '.')); if (v > 0) void setGoal(Math.round(v * 1000)) }}>{t('common.save')}</Button>
        </styled.div>
      </Sheet>
      <Sheet open={customOpen} onClose={() => setCustomOpen(false)} title={t('water.otherTitle')}>
        <styled.div display="flex" flexDirection="column" gap="4">
          <Field label={t('water.otherLabel')}><Input inputMode="numeric" autoFocus value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ''))} placeholder="300" /></Field>
          <styled.div display="flex" flexWrap="wrap" gap="2">
            {[150, 200, 300, 350, 750, 1000].map((ml) => <Chip key={ml} onClick={() => { setCustomOpen(false); void add(ml) }}>{amount(ml)}</Chip>)}
          </styled.div>
          <Button variant="solid" onClick={() => { const v = Number(custom); if (v >= 1 && v <= 3000) { setCustomOpen(false); void add(v) } }}>{t('water.add')}</Button>
        </styled.div>
      </Sheet>
    </Card>
  )
}

const RULER_FROM = 0, RULER_TO = 24
const hourOf = (d: Date) => d.getHours() + d.getMinutes() / 60

/**
 * The day's sips on a line across the whole day: a drop at each glass's time (bigger for more water) and a mark for now,
 * so the rhythm shows at a glance (a long gap since lunch is easy to see).
 */
function DayRuler({ entries, amount, undo }: { entries: WaterEntry[]; amount: (ml: number) => string; undo: React.ReactNode }) {
  const { t, i18n } = useTranslation()
  const now = new Date()
  const pos = (h: number) => `${(Math.min(RULER_TO, Math.max(RULER_FROM, h)) - RULER_FROM) / (RULER_TO - RULER_FROM) * 100}%`
  const last = entries.at(-1)
  const time = (iso: string) => new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })
  const summary = last ? t('water.ruler', { count: entries.length, time: time(last.at) }) : t('water.rulerEmpty')
  return (
    <div className="water-ruler">
      <div className="water-ruler-line" role="img" aria-label={summary}>
        <span className="water-ruler-now" style={{ left: pos(hourOf(now)) }} aria-hidden />
        {entries.map((e) => {
          const size = Math.round(8 + Math.min(1, e.ml / 1000) * 10)
          return <span key={e.id} className="water-ruler-sip" style={{ left: pos(hourOf(new Date(e.at))), width: size, height: size * 1.2 }} title={`${time(e.at)} · ${amount(e.ml)}`} aria-hidden />
        })}
      </div>
      <div className="water-ruler-scale" aria-hidden>{[0, 6, 12, 18, 24].map((h) => <span key={h}>{h}h</span>)}</div>
      {/* the last glass and the way to take it back, side by side */}
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2" mt="1" minH="32px">
        <Muted fontSize="12px">{summary}</Muted>
        {undo}
      </styled.div>
    </div>
  )
}
