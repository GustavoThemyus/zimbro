import { ArrowUpRight, Bell, CalendarBlank, CalendarCheck, CaretLeft, CaretRight, CheckCircle, Clock, ListChecks, MapPin, Plus, Repeat, Trash } from '@phosphor-icons/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { ListSkeleton } from '../../components/skeletons'
import { Badge, Button, ButtonRow, Card, CheckBall, Chip, EmptyState, Eyebrow, Field, IconRing, Input, Muted, NativeSelect, Sheet, Toggle } from '../../components/ui'
import { optimistic, tempId } from '../../lib/optimistic'
import { useConfirm } from '../../components/ui/Confirm'
import { api } from '../../lib/api'
import type { FinReward, TaskPriority } from '../../lib/types'
import { WEEKDAY_KEYS } from './common'

export interface Appointment {
  id: string; title: string; description: string; notes: string; location: string; priority: TaskPriority
  startOn: string; time: string | null; repeatWeekdays: string | null; remindMinutes: number | null
  doneOn: string | null; nextOn: string | null; today: boolean; overdue: boolean
}
const KEY = ['routine', 'appointments']
export const useAppointments = () => useQuery({ queryKey: KEY, queryFn: () => api<Appointment[]>('/api/routine/appointments') })
const REMINDERS = [null, 0, 15, 30, 60, 120, 1440] as const

function useWhen() {
  const { t, i18n } = useTranslation()
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { weekday: 'short', day: 'numeric', month: 'short' })
  const days = (w: string) => w === '1111111' ? t('routine.appt.everyDay') : WEEKDAY_KEYS.filter((_, i) => w[i] === '1').map((k) => t(`routine.weekday.${k}`)).join(', ')
  return { date, days }
}

/** One appointment: done ball, title, and a meta line (when, where, repeat). Tapping the text opens it. */
function Row({ a, onOpen, onDone, first }: { a: Appointment; onOpen: () => void; onDone?: () => void; first: boolean }) {
  const { t } = useTranslation()
  const { date, days } = useWhen()
  const done = !!a.doneOn
  return (
    <styled.div display="flex" alignItems="flex-start" gap="3" py="3" style={first ? undefined : { borderTop: '1px solid var(--colors-hairline)' }}>
      <styled.button type="button" onClick={onDone} disabled={done || !onDone} aria-label={t('routine.appt.markDone', { title: a.title })}
        bg="transparent" borderWidth="0" p="0" mt="0.5" cursor={done ? 'default' : 'pointer'} display="inline-flex" minW="44px" minH="44px" alignItems="flex-start" justifyContent="center">
        <CheckBall checked={done} size={24} />
      </styled.button>
      <styled.button type="button" onClick={onOpen} className="edge-row" flex="1" minW="0" textAlign="left" bg="transparent" borderWidth="0" px="2" mx="-2" py="1.5" my="-1.5" borderRadius="control" cursor="pointer" color="inherit">
        <styled.span display="flex" alignItems="center" gap="2" flexWrap="wrap">
          <styled.span fontSize="15px" fontWeight="500" style={done ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{a.title}</styled.span>
          {a.priority === 'HIGH' && !done && <Badge tone="negative">{t('routine.prio.HIGH')}</Badge>}
          {a.overdue && <Badge tone="negative">{t('routine.appt.overdue')}</Badge>}
        </styled.span>
        <styled.span display="flex" flexWrap="wrap" gap="3" mt="1" fontSize="13px" color="muted">
          <styled.span display="inline-flex" alignItems="center" gap="1"><CalendarBlank size={14} weight="light" aria-hidden />
            {done ? t('routine.appt.doneOn', { date: date(a.doneOn!) }) : a.today ? t('routine.appt.today') : date(a.overdue ? a.startOn : (a.nextOn ?? a.startOn))}</styled.span>
          {a.time && <styled.span display="inline-flex" alignItems="center" gap="1"><Clock size={14} weight="light" aria-hidden />{a.time.slice(0, 5)}</styled.span>}
          {a.location && <styled.span display="inline-flex" alignItems="center" gap="1" maxW="200px" truncate><MapPin size={14} weight="light" aria-hidden />{a.location}</styled.span>}
          {a.repeatWeekdays && <styled.span display="inline-flex" alignItems="center" gap="1"><Repeat size={14} weight="light" aria-hidden />{days(a.repeatWeekdays)}</styled.span>}
          {a.remindMinutes !== null && !done && <Bell size={14} weight="light" aria-label={t('routine.appt.reminder')} />}
        </styled.span>
        {a.description && <Muted fontSize="13px" mt="1" lineClamp={2}>{a.description}</Muted>}
      </styled.button>
    </styled.div>
  )
}

function useDone(onReward: (r: FinReward) => void) {
  const qc = useQueryClient()
  return async (a: Appointment) => {
    const prev = qc.getQueryData<Appointment[]>(KEY)
    // optimistic: it shows as done right away
    if (prev) qc.setQueryData<Appointment[]>(KEY, prev.map((x) => (x.id === a.id ? { ...x, doneOn: new Date().toISOString().slice(0, 10), nextOn: null, today: false, overdue: false } : x)))
    try {
      const r = await api<{ reward: FinReward }>(`/api/routine/appointments/${a.id}/done`, { method: 'POST' })
      onReward(r.reward)
      void qc.invalidateQueries({ queryKey: ['gamification'] })
    } catch { if (prev) qc.setQueryData(KEY, prev) }
    void qc.invalidateQueries({ queryKey: KEY })
  }
}

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const weekdayIdx = (iso: string) => (new Date(`${iso}T12:00:00`).getDay() + 6) % 7

/** Whether an appointment shows on a day: done ones on the day they were done; repeating ones on their weekdays from today on; the rest on their date. */
function occursOn(a: Appointment, iso: string, todayIso: string): boolean {
  if (a.doneOn) return iso === a.doneOn
  if (a.repeatWeekdays) return a.repeatWeekdays[weekdayIdx(iso)] === '1' && iso >= a.startOn && iso >= todayIso
  return iso === a.startOn
}

/** Month grid, Monday first; each day carries a dot when something is on it. */
function MonthCalendar({ month, setMonth, selected, onPick, todayIso, mark }: {
  month: Date; setMonth: (d: Date) => void; selected: string; onPick: (iso: string) => void; todayIso: string; mark: (iso: string) => 'open' | 'done' | null
}) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const lead = (first.getDay() + 6) % 7
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => isoOf(new Date(month.getFullYear(), month.getMonth(), i + 1)))]
  // weekday initials from a known Monday (5 Jan 2026)
  const heads = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString(lng, { weekday: 'narrow' }))
  const title = first.toLocaleDateString(lng, { month: 'long', year: 'numeric' })
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="3">
        <Eyebrow>{cap(title)}</Eyebrow>
        <styled.div display="flex" gap="1">
          <Button variant="ghost" size="sm" aria-label={t('routine.appt.prevMonth')} icon={<CaretLeft size={18} weight="light" aria-hidden />} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
          <Button variant="ghost" size="sm" aria-label={t('routine.appt.nextMonth')} icon={<CaretRight size={18} weight="light" aria-hidden />} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
        </styled.div>
      </styled.div>
      <div className="cal-grid" role="grid" aria-label={title}>
        {heads.map((h, i) => <span key={`h${i}`} className="cal-head" aria-hidden>{h}</span>)}
        {cells.map((iso, i) => {
          if (!iso) return <span key={`e${i}`} />
          const m = mark(iso)
          const label = new Date(`${iso}T12:00:00`).toLocaleDateString(lng, { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <button key={iso} type="button" className="cal-day" data-selected={iso === selected || undefined} data-today={iso === todayIso || undefined}
              aria-pressed={iso === selected} aria-label={m ? `${label}, ${t('routine.appt.hasItems')}` : label} onClick={() => onPick(iso)}>
              {Number(iso.slice(8))}
              <span className="cal-dot" data-kind={m ?? undefined} aria-hidden />
            </button>
          )
        })}
      </div>
    </Card>
  )
}

export function AppointmentsTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t, i18n } = useTranslation()
  const { data } = useAppointments()
  const [editing, setEditing] = useState<Appointment | 'new' | null>(null)
  const todayIso = isoOf(new Date())
  const [selected, setSelected] = useState(todayIso)
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [panel, setPanel] = useState<'todo' | 'done' | null>(null)
  const dayRef = useRef<HTMLDivElement>(null)
  const [newOn, setNewOn] = useState<string | null>(null)
  const done = useDone(onReward)
  if (!data) return <ListSkeleton rows={4} aside />
  const lng = i18n.language
  const open = data.filter((a) => !a.doneOn)
  const now = open.filter((a) => a.overdue || a.today)
  const later = open.filter((a) => !a.overdue && !a.today)
  const finished = data.filter((a) => a.doneOn)
  const list = (items: Appointment[], canDo = true) => items.map((a, i) => <Row key={a.id} a={a} first={i === 0} onOpen={() => setEditing(a)} onDone={canDo ? () => void done(a) : undefined} />)

  const mark = (iso: string) => {
    const on = data.filter((a) => occursOn(a, iso, todayIso))
    return on.some((a) => !a.doneOn) ? 'open' as const : on.length ? 'done' as const : null
  }
  const onDay = data.filter((a) => occursOn(a, selected, todayIso)).sort((x, y) => Number(!!x.doneOn) - Number(!!y.doneOn) || (x.time ?? '99').localeCompare(y.time ?? '99'))
  // what comes after the chosen day: the next date of each open appointment
  const nextOf = (a: Appointment) => {
    for (let k = 1; k <= 60; k++) { const d = new Date(`${selected}T12:00:00`); d.setDate(d.getDate() + k); const iso = isoOf(d); if (occursOn(a, iso, todayIso)) return iso }
    return null
  }
  const upcoming = open.map((a) => ({ a, on: nextOf(a) })).filter((x): x is { a: Appointment; on: string } => !!x.on).sort((x, y) => x.on.localeCompare(y.on) || (x.a.time ?? '99').localeCompare(y.a.time ?? '99')).slice(0, 4)
  // the month's to-do: open appointments with a date in the month shown (overdue ones count in the current month)
  const ym = isoOf(month).slice(0, 7)
  const monthTodo = open.filter((a) => (a.overdue && ym === todayIso.slice(0, 7)) || Array.from({ length: 31 }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`).some((iso) => occursOn(a, iso, todayIso))).length
  const dayTitle = new Date(`${selected}T12:00:00`).toLocaleDateString(lng, { weekday: 'long', day: 'numeric', month: 'long' })
  const pick = (iso: string) => {
    setSelected(iso)
    // on the phone the day sits under the calendar: bring it into view
    if (window.matchMedia('(max-width: 1023px)').matches) requestAnimationFrame(() => dayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  }
  return (
    <>
      <TwoCol
        main={
          <styled.div display="flex" flexDirection="column" gap={{ base: '3', lg: '4' }}>
            <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => { setNewOn(null); setEditing('new') }}>{t('routine.appt.new')}</Button>
            <MonthCalendar month={month} setMonth={setMonth} selected={selected} onPick={pick} todayIso={todayIso} mark={mark} />
            <styled.div display="flex" gap="2" flexWrap="wrap">
              <Button variant={panel === 'todo' ? 'solid' : 'outline'} aria-expanded={panel === 'todo'} onClick={() => setPanel(panel === 'todo' ? null : 'todo')}
                icon={<ListChecks size={20} weight="light" aria-hidden />}>
                {t('routine.appt.todoMonth', { count: monthTodo })}
              </Button>
              <Button variant={panel === 'done' ? 'solid' : 'outline'} aria-expanded={panel === 'done'} onClick={() => setPanel(panel === 'done' ? null : 'done')}
                icon={<CheckCircle size={20} weight="light" aria-hidden />}>
                {t('routine.appt.finishedCount', { count: finished.length })}
              </Button>
            </styled.div>
            {panel === 'todo' && (
              <Card>
                <Eyebrow mb="1">{t('routine.appt.now')}</Eyebrow>
                {now.length === 0 ? <Muted fontSize="13px" py="2">{t('routine.appt.nothingToday')}</Muted> : list(now)}
                <Eyebrow mt="4" mb="1">{t('routine.appt.upcoming')}</Eyebrow>
                {later.length === 0 ? <EmptyState icon={CalendarCheck}>{t('routine.appt.empty')}</EmptyState> : list(later)}
              </Card>
            )}
            {panel === 'done' && (
              <Card><Eyebrow mb="1">{t('routine.appt.finished')}</Eyebrow>{finished.length ? list(finished, false) : <Muted fontSize="13px" py="2">{t('routine.appt.noneFinished')}</Muted>}</Card>
            )}
          </styled.div>
        }
        aside={
          <div ref={dayRef}>
            <Card>
              <Eyebrow mb="2">{selected === todayIso ? `${t('routine.appt.today')}, ${dayTitle}` : cap(dayTitle)}</Eyebrow>
              {onDay.length === 0 ? (
                <styled.button type="button" onClick={() => { setNewOn(selected); setEditing('new') }} className="cal-free"
                  display="flex" alignItems="center" gap="3" w="full" textAlign="left" bg="transparent" borderWidth="0" p="0" py="2" cursor="pointer" color="inherit">
                  <IconRing icon={CalendarBlank} size={44} />
                  <styled.span display="flex" flexDirection="column">
                    <styled.span fontSize="15px" fontWeight="600">{t('routine.appt.freeDay')}</styled.span>
                    <Muted fontSize="13px">{t('routine.appt.freeHint')}</Muted>
                  </styled.span>
                </styled.button>
              ) : (
                <>
                  {list(onDay.filter((a) => !a.doneOn))}
                  {list(onDay.filter((a) => a.doneOn), false)}
                  <Button variant="ghost" size="sm" mt="1" icon={<Plus size={18} weight="light" aria-hidden />} onClick={() => { setNewOn(selected); setEditing('new') }}>{t('routine.appt.addOnDay')}</Button>
                </>
              )}
              {upcoming.length > 0 && (
                <>
                  <Eyebrow mt="4" mb="1">{t('routine.appt.upcoming')}</Eyebrow>
                  {upcoming.map(({ a, on }, i) => (
                    <styled.button key={a.id} type="button" onClick={() => pick(on)} display="flex" flexDirection="column" alignItems="flex-start" w="full" textAlign="left"
                      bg="transparent" borderWidth="0" px="0" py="2.5" cursor="pointer" color="inherit" style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                      <styled.span fontSize="14px" fontWeight="500">{a.title}</styled.span>
                      <Muted fontSize="12px">{new Date(`${on}T12:00:00`).toLocaleDateString(lng, { weekday: 'long', day: 'numeric', month: 'short' })}{a.time ? ` · ${a.time.slice(0, 5)}` : ''}</Muted>
                    </styled.button>
                  ))}
                </>
              )}
            </Card>
          </div>
        }
      />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('routine.appt.new') : t('routine.appt.edit')}>
        {editing !== null && <AppointmentForm a={editing === 'new' ? null : editing} day={newOn} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}

/** Today's appointments as a compact card for the "Today" tab; nothing when there are none. */
export function TodayAppointments({ onReward, onOpenAll }: { onReward: (r: FinReward) => void; onOpenAll: () => void }) {
  const { t } = useTranslation()
  const { data } = useAppointments()
  const done = useDone(onReward)
  const items = (data ?? []).filter((a) => !a.doneOn && (a.today || a.overdue))
  if (!items.length) return null
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="1">
        <Eyebrow>{t('routine.appt.todayCard')}</Eyebrow>
        <button type="button" className="nav-hint" onClick={onOpenAll}>{t('routine.appt.seeAll')}<ArrowUpRight size={14} weight="bold" aria-hidden /></button>
      </styled.div>
      {items.map((a, i) => <Row key={a.id} a={a} first={i === 0} onOpen={onOpenAll} onDone={() => void done(a)} />)}
    </Card>
  )
}

function AppointmentForm({ a, day, onDone }: { a: Appointment | null; day?: string | null; onDone: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const today = new Date()
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const [title, setTitle] = useState(a?.title ?? '')
  const [description, setDescription] = useState(a?.description ?? '')
  const [startOn, setStartOn] = useState(a?.startOn ?? day ?? iso)
  const [time, setTime] = useState(a?.time?.slice(0, 5) ?? '')
  const [priority, setPriority] = useState<TaskPriority>(a?.priority ?? 'NORMAL')
  const [repeat, setRepeat] = useState(!!a?.repeatWeekdays)
  const [weekdays, setWeekdays] = useState(a?.repeatWeekdays ?? '0000000')
  const [remind, setRemind] = useState<string>(a?.remindMinutes === null || a?.remindMinutes === undefined ? '' : String(a.remindMinutes))
  const [location, setLocation] = useState(a?.location ?? '')
  const [notes, setNotes] = useState(a?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  // turning repeat on starts from the chosen date's weekday
  function toggleRepeat(v: boolean) {
    setRepeat(v)
    if (v && weekdays === '0000000') { const wd = (new Date(`${startOn}T12:00:00`).getDay() + 6) % 7; setWeekdays('0000000'.slice(0, wd) + '1' + '0000000'.slice(wd + 1)) }
  }
  async function save() {
    if (!title.trim()) return setError(t('routine.nameRequired'))
    if (repeat && weekdays === '0000000') return setError(t('routine.appt.pickDays'))
    // instant: the sheet closes and the appointment shows in the calendar at once; the server confirms in the background
    const body = { title: title.trim(), description, notes, location, priority, startOn, time: time || null,
      repeatWeekdays: repeat ? weekdays : null, remindMinutes: remind === '' ? null : Number(remind) }
    const todayIso = isoOf(new Date())
    const shown: Appointment = { ...(a ?? { id: tempId(), doneOn: null }), ...body, nextOn: null, today: startOn === todayIso, overdue: !repeat && startOn < todayIso } as Appointment
    onDone()
    await optimistic(qc, [{ key: KEY, apply: (o) => a ? (o as Appointment[]).map((x) => (x.id === a.id ? shown : x)) : [...(o as Appointment[]), shown] }],
      () => api(a ? `/api/routine/appointments/${a.id}` : '/api/routine/appointments', { method: a ? 'PUT' : 'POST', json: body }))
    void qc.invalidateQueries({ queryKey: KEY })
  }
  async function remove() {
    if (!a || !(await confirm(t('routine.appt.deleteConfirm')))) return
    const prev = qc.getQueryData<Appointment[]>(KEY)
    if (prev) qc.setQueryData<Appointment[]>(KEY, prev.filter((x) => x.id !== a.id))
    onDone()
    try { await api(`/api/routine/appointments/${a.id}`, { method: 'DELETE' }) } catch { if (prev) qc.setQueryData(KEY, prev) }
    void qc.invalidateQueries({ queryKey: KEY })
  }
  async function reopen() {
    if (!a) return
    await api(`/api/routine/appointments/${a.id}/reopen`, { method: 'POST' })
    void qc.invalidateQueries({ queryKey: KEY })
    // reopening takes the reward back: tokens, levels and achievements change too
    void qc.invalidateQueries({ queryKey: ['gamification'] }); void qc.invalidateQueries({ queryKey: ['achievements'] })
    onDone()
  }
  const reminderLabel = (m: number | null) => m === null ? t('routine.appt.remind.none') : m === 0 ? t('routine.appt.remind.atTime') : m < 60 ? t('routine.appt.remind.min', { n: m }) : m < 1440 ? t('routine.appt.remind.hours', { n: m / 60 }) : t('routine.appt.remind.day')

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('routine.appt.title')}><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus={!a} /></Field>
      <Field label={t('routine.appt.description')}><Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
      <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="3">
        <Field label={repeat ? t('routine.appt.startsOn') : t('routine.appt.date')}><Input type="date" value={startOn} onChange={(e) => setStartOn(e.target.value)} required /></Field>
        <Field label={t('routine.appt.time')}><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </styled.div>
      <Field label={t('routine.priority')}>
        <NativeSelect value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
          <option value="LOW">{t('routine.prio.LOW')}</option><option value="NORMAL">{t('routine.prio.NORMAL')}</option><option value="HIGH">{t('routine.prio.HIGH')}</option>
        </NativeSelect>
      </Field>
      <Toggle label={t('routine.appt.repeat')} checked={repeat} onChange={toggleRepeat} />
      {repeat && (
        <Field group label={t('routine.appt.repeatOn')} hint={t('routine.appt.repeatHint')}>
          <styled.div display="flex" flexWrap="wrap" gap="2">
            {WEEKDAY_KEYS.map((k, i) => (
              <Chip key={k} ball active={weekdays[i] === '1'} aria-pressed={weekdays[i] === '1'} onClick={() => setWeekdays((w) => w.slice(0, i) + (w[i] === '1' ? '0' : '1') + w.slice(i + 1))}>{t(`routine.weekday.${k}`)}</Chip>
            ))}
          </styled.div>
        </Field>
      )}
      <Field label={t('routine.appt.reminder')} hint={time ? undefined : t('routine.appt.remindNoTime')}>
        <NativeSelect value={remind} onChange={(e) => setRemind(e.target.value)}>
          {REMINDERS.map((m) => <option key={String(m)} value={m === null ? '' : String(m)}>{reminderLabel(m)}</option>)}
        </NativeSelect>
      </Field>
      <Field label={t('routine.appt.location')}><Input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={160} /></Field>
      <Field label={t('routine.notes')}><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={() => void save()}>{t('finance.save')}</Button>
        {a?.doneOn && <Button variant="outline" onClick={() => void reopen()}>{t('routine.appt.reopen')}</Button>}
        {a && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void remove()}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}
