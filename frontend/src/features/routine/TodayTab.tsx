import { optimistic, tempId } from '../../lib/optimistic'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ArrowsDownUp, Clock, Fire, ListBullets, Moon, PencilSimpleLine, Plus, Prohibit, ShieldCheck, SquaresFour, Sun, SunHorizon, type Icon } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { useConfirm } from '../../components/ui/Confirm'
import { ListSkeleton } from '../../components/skeletons'
import { ApiError, api } from '../../lib/api'
import { CATEGORY_COLORS } from '../finance/common'
import type { FinReward, Habit, HabitFrequency, HabitKind, HabitToday, RoutineCheck, RoutineOverview, Shift } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Chip, ChoiceGroup, Eyebrow, Field, IconRing, Input, Muted, NativeSelect, ProgressBar, Segmented, Sheet, CheckBall, Toggle } from '../../components/ui'
import { AiInsightCard } from '../ai/ai'
import { AiSuggest } from '../ai/Suggest'
import { HABIT_ICONS, WEEKDAY_KEYS, habitIcon, useOverview, useRefresh } from './common'
import { TodayAppointments } from './AppointmentsTab'
import { HABIT_KINDS, kindOf, kindsInUse } from './habitKinds'
import { MonthGrid } from './MonthGrid'
import { ReorderHabits } from './ReorderHabits'
import { SHIFTS, sectionsFor } from './shifts'
import { FocusHabit, FormedMark, HabitCoverField, StarterPack, WeekCompareCard } from './HabitBits'
import { splitToday } from './gridMath'
import { pictureByKey, readyPictureUrl } from '../../components/goal-picture'
import { HabitPrayers } from '../prayer/HabitPrayers'
import { DayComplete, claimDayComplete, dayCounts } from './DayComplete'

type View = 'list' | 'grid'
const VIEW_KEY = 'zimbro.routine.view'

/** Two-position switch with icons only: list (today) or the month grid. */
function ViewSwitch({ value, onChange }: { value: View; onChange: (v: View) => void }) {
  const { t } = useTranslation()
  return (
    <styled.div role="radiogroup" aria-label={t('routine.view.label')} display="inline-flex" p="1" gap="1" borderRadius="12px" bg="surface.panel">
      {([['list', ListBullets], ['grid', SquaresFour]] as const).map(([v, I]) => (
        <styled.button key={v} type="button" role="radio" aria-checked={value === v} aria-label={t(`routine.view.${v}`)} title={t(`routine.view.${v}`)} onClick={() => onChange(v)}
          className={value === v ? 'seg-ind' : undefined} w="40px" h="36px" display="grid" placeItems="center" borderWidth="0" borderRadius="9px" cursor="pointer"
          bg="transparent" color={value === v ? 'gray.default' : 'muted'} _focusVisible={{ outline: '1px solid var(--focus)' }}>
          <I size={20} weight={value === v ? 'regular' : 'light'} aria-hidden />
        </styled.button>
      ))}
    </styled.div>
  )
}

const SHIFT_ICON: Record<Shift | 'ANY', Icon> = { MORNING: SunHorizon, AFTERNOON: Sun, NIGHT: Moon, ANY: Clock }

function HabitForm({ habit, onDone }: { habit: Habit | null; onDone: () => void }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const qc = useQueryClient()
  const refresh = useRefresh()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState(habit?.icon ?? 'check-circle')
  const [color, setColor] = useState(habit?.color ?? '#7fc46b')
  const [frequency, setFrequency] = useState<HabitFrequency>(habit?.frequency ?? 'DAILY')
  const [weekdays, setWeekdays] = useState(habit?.weekdays ?? '1111100')
  const [times, setTimes] = useState(habit?.timesPerWeek ?? 3)
  const [shift, setShift] = useState<Shift | 'ANY'>(habit?.shift ?? 'ANY')
  const [image, setImage] = useState<string | null>(habit?.image ?? null)
  const [challenge, setChallenge] = useState(habit?.challenge ?? false)
  const [prayerIds, setPrayerIds] = useState<string[]>(habit?.prayerIds ?? [])
  const [prayerRule, setPrayerRule] = useState<'ANY' | 'ALL'>(habit?.prayerRule ?? 'ANY')
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? 'OTHER')
  const [waterMl, setWaterMl] = useState<number | null>(habit?.waterMl ?? null)
  const [waterText, setWaterText] = useState(habit?.waterMl ? String(habit.waterMl / 1000).replace('.', ',') : '')
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!name.trim()) return setError(t('routine.nameRequired'))
    if (frequency === 'WEEKDAYS' && !weekdays.includes('1')) return setError(t('routine.pickDay'))
    if (waterMl !== null && (waterMl < 50 || waterMl > 3000)) return setError(t('routine.water.range'))
    // instant: the sheet closes and the habit shows (or changes) in the list at once; the server confirms in the background
    const body = { name: name.trim(), icon, color, frequency, weekdays, timesPerWeek: times, shift: shift === 'ANY' ? null : shift, image: image ?? '', challenge, prayerIds, prayerRule, waterMl: waterMl ?? 0, kind }
    const shown: Habit = { ...(habit ?? { id: tempId(), archived: false }), ...body, image: image || null, waterMl }
    onDone()
    await optimistic(qc, [{ key: ['routine', 'overview'], apply: (o) => {
      const ov = o as RoutineOverview
      if (habit) return { ...ov, habits: ov.habits.map((h) => (h.habit.id === habit.id ? { ...h, habit: shown } : h)) }
      const scheduledToday = frequency !== 'WEEKDAYS' || weekdays[(new Date().getDay() + 6) % 7] === '1'
      return { ...ov, habits: [...ov.habits, { habit: shown, scheduledToday, status: null, streak: 0, weekCount: 0, weekTarget: frequency === 'TIMES_PER_WEEK' ? times : 7, doneTotal: 0 }] }
    } }], () => api(habit ? `/api/routine/habits/${habit.id}` : '/api/routine/habits', { method: habit ? 'PUT' : 'POST', json: body }))
    void refresh()
  }
  const remove = async () => {
    if (!habit || !(await confirm(t('routine.deleteHabitConfirm')))) return
    // optimistic: the habit leaves the list at once; the server catches up (or it comes back on error)
    const key = ['routine', 'overview']
    const prev = qc.getQueryData<RoutineOverview>(key)
    if (prev) qc.setQueryData<RoutineOverview>(key, { ...prev, habits: prev.habits.filter((h) => h.habit.id !== habit.id) })
    onDone()
    try { await api(`/api/routine/habits/${habit.id}`, { method: 'DELETE' }) } catch { if (prev) qc.setQueryData(key, prev) }
    void refresh()
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('routine.habitName')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
      <Field label={t('routine.frequency')}>
        <NativeSelect value={frequency} onChange={(e) => setFrequency(e.target.value as HabitFrequency)}>
          <option value="DAILY">{t('routine.freq.DAILY')}</option>
          <option value="WEEKDAYS">{t('routine.freq.WEEKDAYS')}</option>
          <option value="TIMES_PER_WEEK">{t('routine.freq.TIMES_PER_WEEK')}</option>
        </NativeSelect>
      </Field>
      {frequency === 'WEEKDAYS' && (
        <styled.div display="flex" flexWrap="wrap" gap="2" role="group" aria-label={t('routine.days')}>
          {WEEKDAY_KEYS.map((k, i) => (
            <Chip key={k} ball active={weekdays[i] === '1'} onClick={() => setWeekdays(weekdays.slice(0, i) + (weekdays[i] === '1' ? '0' : '1') + weekdays.slice(i + 1))}>{t(`routine.weekday.${k}`)}</Chip>
          ))}
        </styled.div>
      )}
      {frequency === 'TIMES_PER_WEEK' && (
        <Field label={t('routine.timesPerWeek')}>
          <NativeSelect value={times} onChange={(e) => setTimes(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
          </NativeSelect>
        </Field>
      )}
      <Field label={t('routine.kind.label')} hint={t('routine.kind.hint')} group>
        <styled.div display="flex" flexWrap="wrap" gap="2" role="radiogroup" aria-label={t('routine.kind.label')}>
          {HABIT_KINDS.map((k) => <Chip key={k} role="radio" aria-checked={kind === k} mark="radio" active={kind === k} onClick={() => setKind(k)}>{t(`routine.kinds.${k}`)}</Chip>)}
        </styled.div>
      </Field>
      <Field label={t('routine.shift.label')} group>
        <ChoiceGroup<Shift | 'ANY'> label={t('routine.shift.label')} value={shift} onChange={setShift} mark={false}
          options={(['ANY', ...SHIFTS] as (Shift | 'ANY')[]).map((v) => {
            const I = SHIFT_ICON[v]
            return { value: v, label: v === 'ANY' ? t('routine.shift.any') : t(`routine.shift.${v}`), icon: <I size={18} weight="light" aria-hidden /> }
          })} />
      </Field>
      <Field label={t('finance.icon')} group>
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {Object.entries(HABIT_ICONS).map(([k, I]) => (
            <styled.button key={k} type="button" aria-label={t(`icons.${k}`, { defaultValue: k })} aria-pressed={icon === k} onClick={() => setIcon(k)} className="edge-chip" w="44px" h="44px" borderRadius="chip" borderWidth="0" cursor="pointer" display="grid" placeItems="center"
              bg={icon === k ? 'surface.panel' : 'transparent'} color={icon === k ? 'gray.default' : 'muted'}>
              <I size={24} weight="light" aria-hidden style={{ color: icon === k ? color : undefined }} />
            </styled.button>
          ))}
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
      <Field group label={t('routine.cover.label')} hint={t('routine.cover.hint')}><HabitCoverField value={image} onChange={setImage} /></Field>
      <div>
        <Toggle checked={challenge} onChange={setChallenge} label={t('routine.challenge.label')} />
        <Muted fontSize="12px" mt="1" px="4">{t('routine.challenge.hint')}</Muted>
      </div>
      <HabitPrayers ids={prayerIds} onIds={setPrayerIds} rule={prayerRule} onRule={setPrayerRule} />
      <div>
        <Toggle checked={waterMl !== null} onChange={(on) => { setWaterMl(on ? 1000 : null); setWaterText(on ? '1' : '') }} label={t('routine.water.label')} />
        <Muted fontSize="12px" mt="1" px="4">{t('routine.water.hint')}</Muted>
        {waterMl !== null && (
          <styled.div display="flex" flexWrap="wrap" alignItems="center" gap="2" mt="3" px="4">
            {[250, 500, 1000, 1500].map((ml) => (
              <Chip key={ml} active={waterMl === ml} onClick={() => { setWaterMl(ml); setWaterText(String(ml / 1000).replace('.', ',')) }}>
                {ml < 1000 ? `${ml} ml` : `${String(ml / 1000).replace('.', ',')} L`}
              </Chip>
            ))}
            <styled.div display="flex" alignItems="center" gap="2">
              <Input aria-label={t('routine.water.custom')} inputMode="decimal" value={waterText} w="80px"
                onChange={(e) => { setWaterText(e.target.value); const v = Number(e.target.value.replace(',', '.')); setWaterMl(Number.isFinite(v) && v > 0 ? Math.round(v * 1000) : 0) }} />
              <Muted fontSize="13px">L</Muted>
            </styled.div>
          </styled.div>
        )}
      </div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {habit && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function TodayTab({ onReward, onOpenAppointments }: { onReward: (r: FinReward, text?: string) => void; onOpenAppointments?: () => void }) {
  const { t } = useTranslation()
  const { data } = useOverview()
  const refresh = useRefresh()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reordering, setReordering] = useState(false)
  const [complete, setComplete] = useState<{ done: number; skipped: number } | null>(null)
  const [tab, setTab] = useState<'all' | 'todo' | 'done' | 'skipped'>('todo')
  const [kindFilter, setKindFilter] = useState<HabitKind | 'ALL'>('ALL')
  const [view, setViewState] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list'))
  const setView = (v: View) => { localStorage.setItem(VIEW_KEY, v); setViewState(v) }
  if (!data) return <ListSkeleton rows={3} aside />

  const key = ['routine', 'overview']
  /** Optimistic: the screen changes at once, the server confirms (or we roll back) afterwards. */
  const mutate = async (patch: (o: RoutineOverview) => RoutineOverview, call: () => Promise<unknown>, conflict = false) => {
    setError(null)
    const before = qc.getQueryData<RoutineOverview>(key)
    if (before) qc.setQueryData(key, patch(before))
    try {
      const r = await call()
      void refresh()
      return r
    } catch (e) {
      if (before) qc.setQueryData(key, before)
      setError(e instanceof ApiError && e.status === 409 && conflict ? t('routine.noWildcards') : e instanceof ApiError ? e.message : t('auth.errors.network'))
      return null
    }
  }
  const check = async (h: HabitToday, status: 'DONE' | 'SKIP' | 'NONE') => {
    const wasSkip = h.status === 'SKIP'
    const r = await mutate(
      (o) => ({
        ...o,
        habits: o.habits.map((x) => (x.habit.id === h.habit.id ? { ...x, status: status === 'NONE' ? null : status } : x)),
        wildcards: { ...o.wildcards, used: o.wildcards.used + (status === 'SKIP' ? 1 : 0) - (wasSkip && status !== 'SKIP' ? 1 : 0) },
      }),
      () => api<RoutineCheck>(`/api/routine/habits/${h.habit.id}/check`, { method: 'POST', json: { day: data.today, status } }),
      true,
    )
    if (r) onReward((r as RoutineCheck).reward)
    // the last habit of the day: celebrate, once per day
    if (r && status !== 'NONE') {
      const now = qc.getQueryData<RoutineOverview>(key)
      const c = now && dayCounts(now)
      if (now && c?.complete && claimDayComplete(now.today)) setComplete({ done: c.done, skipped: c.skipped })
    }
    // a habit linked to water logs it (or takes it back) on the home card
    if (h.habit.waterMl) void qc.invalidateQueries({ queryKey: ['water'] })
  }
  const excuse = async () => {
    await mutate(
      (o) => ({ ...o, excusedToday: !o.excusedToday }),
      () => api('/api/routine/excuse', { method: 'POST', json: { day: data.today, on: !data.excusedToday } }),
      true,
    )
  }

  const due = data.habits.filter((h) => h.scheduledToday || h.habit.frequency === 'TIMES_PER_WEEK')
  const rest = data.habits.filter((h) => !due.includes(h))
  const doneCount = due.filter((h) => h.status === 'DONE').length
  const left = data.wildcards.limit - data.wildcards.used
  // the area filter only shows with two or more areas in use; a kind no longer in use falls back to all
  const kinds = kindsInUse(due)
  const area = kindFilter !== 'ALL' && kinds.includes(kindFilter) ? kindFilter : 'ALL'
  const split = splitToday(area === 'ALL' ? due : due.filter((h) => kindOf(h) === area))
  // the next thing to do: first open habit in the current part of the day (then the ones after it)
  const focus = tab === 'todo' && !data.excusedToday ? sectionsFor(split.todo, data.shift).flatMap((sec) => sec.habits)[0] ?? null : null
  const shown = split[tab].filter((h) => h !== focus)

  const row = (h: HabitToday) => {
    const I = habitIcon(h.habit.icon)
    const done = h.status === 'DONE', skipped = h.status === 'SKIP'
    // under "Todos" a habit with a cover becomes a full photo card, the name and details over the picture
    const cover = tab === 'all' ? pictureByKey(h.habit.image) : null
    const onPhoto = cover ? { color: '#fff' } : undefined
    return (
      <styled.div key={h.habit.id} className={cover ? 'habit-row habit-card-cover' : 'habit-row'} data-done={done || undefined}
        display="flex" alignItems="center" gap="3" minH="60px" py="2">
        {cover ? <img className="habit-card-img" src={readyPictureUrl(cover.key)} alt="" loading="lazy" decoding="async" /> : pictureByKey(h.habit.image) ? <img className="habit-thumb" src={readyPictureUrl(h.habit.image!)} alt="" loading="lazy" decoding="async" /> : <IconRing icon={I} size={40} color={h.habit.color} />}
        {/* the habit itself marks it done (tap again to undo); editing has its own pencil button */}
        <styled.button type="button" onClick={() => check(h, done ? 'NONE' : 'DONE')} aria-pressed={done} title={done ? t('routine.undo') : t('routine.markDone')}
          bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" minW="0" p="0" minH="44px"
          display="flex" flexDirection="column" justifyContent="center">
          <styled.p className="habit-card-name" fontSize={cover ? '17px' : '15px'} fontWeight={cover ? '600' : undefined} textDecoration={done ? 'line-through' : 'none'} color={done || skipped ? 'muted' : 'inherit'} style={onPhoto} lineClamp="2" overflowWrap="anywhere">{h.habit.name}</styled.p>
          {(
            <styled.span className="habit-card-meta" mt="0.5" display="inline-flex" alignItems="center" gap="2" fontSize="12px" color="muted" fontVariantNumeric="tabular-nums" style={onPhoto}>
              {h.streak > 0 && <styled.span display="inline-flex" alignItems="center" gap="1" title={t('routine.habitStreak', { count: h.streak })}><Fire size={16} weight="fill" aria-hidden style={{ color: 'var(--warning)' }} /><span aria-hidden>{h.streak}</span><styled.span srOnly>{t('routine.habitStreak', { count: h.streak })}</styled.span></styled.span>}
              {kindOf(h) !== 'OTHER' && <span>{t(`routine.kinds.${kindOf(h)}`)}</span>}
              {h.habit.frequency === 'TIMES_PER_WEEK' && <span>{h.weekCount}/{h.weekTarget} {t('routine.thisWeek')}</span>}
              {skipped && <span>{t('routine.wildcardUsed')}</span>}
              {!skipped && h.habit.challenge && <FormedMark total={h.doneTotal} />}
            </styled.span>
          )}
        </styled.button>
        <styled.button type="button" aria-label={`${t('routine.editHabit')}: ${h.habit.name}`} title={t('routine.editHabit')} onClick={() => setEditing(h.habit)}
          className="icon-ghost" w="44px" h="44px" borderRadius="pill" borderWidth="0" bg="transparent" cursor="pointer" display="grid" placeItems="center" flexShrink="0">
          <PencilSimpleLine size={20} weight="light" aria-hidden />
        </styled.button>
        {!done && (
          <styled.button type="button" aria-label={skipped ? t('routine.undo') : t('routine.useWildcard')} title={skipped ? t('routine.undo') : t('routine.useWildcard')}
            onClick={() => check(h, skipped ? 'NONE' : 'SKIP')} disabled={!skipped && left <= 0}
            className="icon-ghost" w="44px" h="44px" borderRadius="pill" borderWidth="0" bg="transparent" cursor="pointer" display="grid" placeItems="center" flexShrink="0"
            opacity={!skipped && left <= 0 ? 0.35 : 1} style={{ color: skipped ? 'var(--warning)' : undefined }}>
            <ShieldCheck size={20} weight={skipped ? 'fill' : 'light'} aria-hidden />
          </styled.button>
        )}
        <styled.button type="button" aria-label={done ? t('routine.undo') : t('routine.markDone')} aria-pressed={done} onClick={() => check(h, done ? 'NONE' : 'DONE')}
          w="44px" h="44px" display="grid" placeItems="center" bg="transparent" borderWidth="0" borderRadius="pill" cursor="pointer" p="0" flexShrink="0">
          <CheckBall checked={done} size={32} className="check-ball check-lg" />
        </styled.button>
      </styled.div>
    )
  }

  const switchRow = <styled.div display="flex" justifyContent="flex-start" mb="3"><ViewSwitch value={view} onChange={setView} /></styled.div>
  if (view === 'grid') return <>{switchRow}<MonthGrid onReward={onReward} /></>

  return (
    <>
    {complete && <DayComplete done={complete.done} skipped={complete.skipped} onClose={() => setComplete(null)} />}
    {/* adding a habit is the first thing on the tab, beside the view switch */}
    <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="3" flexWrap="wrap">
      <ViewSwitch value={view} onChange={setView} />
      <Button variant="solid" icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('routine.newHabit')}</Button>
    </styled.div>
    <TwoCol main={
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2" mb="3">
          <styled.div display="flex" alignItems="center" gap="3" minW="0">
            <Eyebrow>{t('routine.today')}</Eyebrow>
            {(data.dayStreak ?? 0) > 0 && (
              <styled.span display="inline-flex" alignItems="center" gap="1" fontSize="13px" fontWeight="600" fontVariantNumeric="tabular-nums" title={t('routine.dayStreakHint')}>
                <Fire size={16} weight="fill" aria-hidden style={{ color: 'var(--warning)' }} />{t('routine.dayStreak', { count: data.dayStreak })}
              </styled.span>
            )}
          </styled.div>
          <styled.div display="flex" alignItems="center" gap="2">
            {data.habits.length > 1 && (
              <Button size="sm" variant="outline" icon={reordering ? undefined : <ArrowsDownUp size={18} weight="light" aria-hidden />} aria-pressed={reordering} onClick={() => setReordering((v) => !v)}>
                {reordering ? t('routine.reorder.done') : t('routine.reorder.start')}
              </Button>
            )}
            {!reordering && <Badge tone={data.excusedToday ? 'muted' : 'positive'}>{data.excusedToday ? t('routine.excusedDay') : `${doneCount}/${due.length}`}</Badge>}
          </styled.div>
        </styled.div>
        {reordering ? <ReorderHabits habits={data.habits.map((h) => h.habit)} /> : <>
          <ProgressBar label={t('routine.today')} value={due.length ? (doneCount / due.length) * 100 : 0} />
          {data.habits.length === 0 ? <StarterPack onAdded={() => void refresh()} /> : <>
            {due.length > 0 && (
              <styled.div mt="3">
                <Segmented<'all' | 'todo' | 'done' | 'skipped'> label={t('routine.todayTabs.label')} value={tab} onChange={setTab}
                  options={(['all', 'todo', 'done', 'skipped'] as const).map((k) => ({ value: k, label: t(`routine.todayTabs.${k}`, { count: split[k].length }) }))} />
              </styled.div>
            )}
            {kinds.length > 1 && (
              <styled.div mt="3" display="flex" gap="2" overflowX="auto" pb="1" role="radiogroup" aria-label={t('routine.kind.filter')}>
                {(['ALL', ...kinds] as (HabitKind | 'ALL')[]).map((k) => (
                  <Chip key={k} role="radio" aria-checked={area === k} active={area === k} onClick={() => setKindFilter(k)} flexShrink="0">{k === 'ALL' ? t('routine.kind.all') : t(`routine.kinds.${k}`)}</Chip>
                ))}
              </styled.div>
            )}
            {focus && <styled.div mt="3"><FocusHabit h={focus} wildcardsLeft={left} onDone={() => check(focus, 'DONE')} onSkip={() => check(focus, 'SKIP')} onOpen={() => setEditing(focus.habit)} /></styled.div>}
            {tab === 'todo' && !focus && due.length > 0 && <Muted fontSize="13px" mt="3">{data.excusedToday ? t('routine.excusedDay') : t('routine.todayTabs.allDone')}</Muted>}
            {(tab === 'done' || tab === 'skipped') && shown.length === 0 && <Muted fontSize="13px" mt="3">{t(`routine.todayTabs.empty.${tab}`)}</Muted>}
            <styled.div mt="2">
              {!shown.some((h) => h.habit.shift) ? shown.map(row) : sectionsFor(shown, data.shift).map((sec) => {
                const I = SHIFT_ICON[sec.shift ?? 'ANY']
                const now = sec.shift === data.shift
                const done = sec.habits.filter((h) => h.status === 'DONE').length
                return (
                  <styled.section key={sec.shift ?? 'ANY'} aria-label={sec.shift ? t(`routine.shift.${sec.shift}`) : t('routine.shift.any')} mt="3" _first={{ mt: '1' }}>
                    <styled.h3 display="flex" alignItems="center" gap="2" fontSize="13px" fontWeight="600" color={now ? 'gray.default' : 'muted'} pb="1">
                      <I size={18} weight={now ? 'regular' : 'light'} aria-hidden style={now ? { color: 'var(--accent)' } : undefined} />
                      {sec.shift ? t(`routine.shift.${sec.shift}`) : t('routine.shift.any')}
                      {now && <styled.span fontSize="12px" fontWeight="500" style={{ color: 'var(--accent)' }}>· {t('routine.shift.now')}</styled.span>}
                      {(tab === 'todo' || tab === 'all') && <styled.span ml="auto" fontWeight="400" color="muted" fontVariantNumeric="tabular-nums">{done}/{sec.habits.length}</styled.span>}
                    </styled.h3>
                    {sec.habits.map(row)}
                  </styled.section>
                )
              })}
            </styled.div>
          </>}
        </>}
        {error && <Muted role="alert" color="negative">{error}</Muted>}
      </Card>
    } aside={<>
      <TodayAppointments onReward={onReward} onOpenAll={() => onOpenAppointments?.()} />
      {data.lastWeek && <WeekCompareCard week={data.week} lastWeek={data.lastWeek} />}
      {rest.length > 0 && (
        <Card>
          <Eyebrow mb="2">{t('routine.notToday')}</Eyebrow>
          {rest.map(row)}
        </Card>
      )}
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3">
          <div>
            <Eyebrow>{t('routine.wildcards')}</Eyebrow>
            <Muted fontSize="13px" mt="1">{t('routine.wildcardsLeft', { left, limit: data.wildcards.limit })}</Muted>
          </div>
          <Button size="sm" variant="outline" icon={<Prohibit size={20} weight="light" aria-hidden />} onClick={excuse} disabled={!data.excusedToday && left <= 0}>
            {data.excusedToday ? t('routine.undoExcuse') : t('routine.excuseDay')}
          </Button>
        </styled.div>
      </Card>
      <AiInsightCard module="ROUTINE" />
      <AiSuggest module="ROUTINE" onSaved={() => void refresh()} />
    </>} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('routine.newHabit') : t('routine.editHabit')}>
        {editing !== null && <HabitForm habit={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
