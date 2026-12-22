import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Fire, Plus, Prohibit, ShieldCheck } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ApiError, api } from '../../lib/api'
import { CATEGORY_COLORS } from '../finance/common'
import type { FinReward, Habit, HabitFrequency, HabitToday, RoutineCheck } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Chip, Eyebrow, Field, IconRing, Input, Muted, NativeSelect, ProgressBar, Sheet } from '../../components/ui'
import { AiInsightCard } from '../ai/ai'
import { AiSuggest } from '../ai/Suggest'
import { HABIT_ICONS, WEEKDAY_KEYS, habitIcon, useOverview, useRefresh } from './common'

function HabitForm({ habit, onDone }: { habit: Habit | null; onDone: () => void }) {
  const { t } = useTranslation()
  const refresh = useRefresh()
  const [name, setName] = useState(habit?.name ?? '')
  const [icon, setIcon] = useState(habit?.icon ?? 'check-circle')
  const [color, setColor] = useState(habit?.color ?? CATEGORY_COLORS[7])
  const [frequency, setFrequency] = useState<HabitFrequency>(habit?.frequency ?? 'DAILY')
  const [weekdays, setWeekdays] = useState(habit?.weekdays ?? '1111100')
  const [times, setTimes] = useState(habit?.timesPerWeek ?? 3)
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!name.trim()) return setError(t('routine.nameRequired'))
    if (frequency === 'WEEKDAYS' && !weekdays.includes('1')) return setError(t('routine.pickDay'))
    try {
      const body = { name: name.trim(), icon, color, frequency, weekdays, timesPerWeek: times }
      await api(habit ? `/api/routine/habits/${habit.id}` : '/api/routine/habits', { method: habit ? 'PUT' : 'POST', json: body })
      await refresh(); onDone()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!habit || !window.confirm(t('routine.deleteHabitConfirm'))) return
    await api(`/api/routine/habits/${habit.id}`, { method: 'DELETE' }); await refresh(); onDone()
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
            <Chip key={k} active={weekdays[i] === '1'} onClick={() => setWeekdays(weekdays.slice(0, i) + (weekdays[i] === '1' ? '0' : '1') + weekdays.slice(i + 1))}>{t(`routine.weekday.${k}`)}</Chip>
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
      <Field label={t('finance.icon')}>
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {Object.entries(HABIT_ICONS).map(([k, I]) => (
            <styled.button key={k} type="button" aria-label={k} aria-pressed={icon === k} onClick={() => setIcon(k)} className="glass-chip" w="44px" h="44px" borderRadius="chip" borderWidth="0" cursor="pointer" display="grid" placeItems="center"
              bg={icon === k ? 'surface.panel' : 'transparent'} color={icon === k ? 'gray.default' : 'muted'}>
              <I size={22} weight="light" aria-hidden style={{ color: icon === k ? color : undefined }} />
            </styled.button>
          ))}
        </styled.div>
      </Field>
      <Field label={t('finance.color')}>
        <styled.div role="radiogroup" aria-label={t('finance.color')} display="flex" flexWrap="wrap" gap="3">
          {CATEGORY_COLORS.map((c) => (
            <styled.button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} w="32px" h="32px" borderRadius="pill" cursor="pointer" borderWidth="0"
              style={{ background: c, boxShadow: color === c ? '0 0 0 2px var(--canvas), 0 0 0 4px ' + c : 'none' }} />
          ))}
        </styled.div>
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {habit && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function TodayTab({ onReward }: { onReward: (r: FinReward, text?: string) => void }) {
  const { t } = useTranslation()
  const { data } = useOverview()
  const refresh = useRefresh()
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!data) return <Muted>{t('common.loading')}</Muted>

  const check = async (h: HabitToday, status: 'DONE' | 'SKIP' | 'NONE') => {
    setError(null)
    try {
      const r = await api<RoutineCheck>(`/api/routine/habits/${h.habit.id}/check`, { method: 'POST', json: { day: data.today, status } })
      await refresh(); onReward(r.reward)
    } catch (e) { setError(e instanceof ApiError && e.status === 409 ? t('routine.noWildcards') : e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const excuse = async () => {
    setError(null)
    try { await api('/api/routine/excuse', { method: 'POST', json: { day: data.today, on: !data.excusedToday } }); await refresh() }
    catch (e) { setError(e instanceof ApiError && e.status === 409 ? t('routine.noWildcards') : t('auth.errors.network')) }
  }

  const due = data.habits.filter((h) => h.scheduledToday || h.habit.frequency === 'TIMES_PER_WEEK')
  const rest = data.habits.filter((h) => !due.includes(h))
  const doneCount = due.filter((h) => h.status === 'DONE').length
  const left = data.wildcards.limit - data.wildcards.used

  const row = (h: HabitToday) => {
    const I = habitIcon(h.habit.icon)
    const done = h.status === 'DONE', skipped = h.status === 'SKIP'
    return (
      <styled.div key={h.habit.id} display="flex" alignItems="center" gap="3" py="2">
        <IconRing icon={I} size={40} color={h.habit.color} />
        <styled.button type="button" onClick={() => setEditing(h.habit)} bg="transparent" borderWidth="0" cursor="pointer" textAlign="left" color="inherit" flex="1" minW="0" p="0">
          <styled.p fontSize="15px" textDecoration={done ? 'line-through' : 'none'} color={done || skipped ? 'muted' : 'inherit'} truncate>{h.habit.name}</styled.p>
          <styled.span display="inline-flex" alignItems="center" gap="2" fontSize="12px" color="muted">
            {h.streak > 0 && <><Fire size={14} weight="fill" aria-hidden style={{ color: 'var(--warning)' }} />{h.streak}</>}
            {h.habit.frequency === 'TIMES_PER_WEEK' && <span>{h.weekCount}/{h.weekTarget} {t('routine.thisWeek')}</span>}
            {skipped && <span>{t('routine.wildcardUsed')}</span>}
          </styled.span>
        </styled.button>
        <styled.button type="button" aria-label={done ? t('routine.undo') : t('routine.markDone')} aria-pressed={done} onClick={() => check(h, done ? 'NONE' : 'DONE')}
          className="glass-chip" w="44px" h="44px" borderRadius="pill" borderWidth="0" cursor="pointer" display="grid" placeItems="center"
          style={{ background: done ? 'var(--positive)' : undefined, color: done ? '#101010' : undefined }}>
          <Check size={22} weight={done ? 'bold' : 'light'} aria-hidden />
        </styled.button>
        {!done && (
          <styled.button type="button" aria-label={skipped ? t('routine.undo') : t('routine.useWildcard')} onClick={() => check(h, skipped ? 'NONE' : 'SKIP')} disabled={!skipped && left <= 0}
            className="glass-chip" w="44px" h="44px" borderRadius="pill" borderWidth="0" cursor="pointer" display="grid" placeItems="center" opacity={!skipped && left <= 0 ? 0.4 : 1}
            style={{ color: skipped ? 'var(--warning)' : undefined }}>
            <ShieldCheck size={22} weight={skipped ? 'fill' : 'light'} aria-hidden />
          </styled.button>
        )}
      </styled.div>
    )
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      <Card>
        <styled.div display="flex" alignItems="center" justifyContent="space-between" mb="3">
          <Eyebrow>{t('routine.today')}</Eyebrow>
          <Badge tone={data.excusedToday ? 'muted' : 'positive'}>{data.excusedToday ? t('routine.excusedDay') : `${doneCount}/${due.length}`}</Badge>
        </styled.div>
        <ProgressBar label={t('routine.today')} value={due.length ? (doneCount / due.length) * 100 : 0} />
        {data.habits.length === 0 ? <Muted mt="3">{t('routine.habitsEmpty')}</Muted> : <styled.div mt="2">{due.map(row)}</styled.div>}
        {error && <Muted role="alert" color="negative">{error}</Muted>}
      </Card>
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
          <Button size="sm" variant="outline" icon={<Prohibit size={18} weight="light" aria-hidden />} onClick={excuse} disabled={!data.excusedToday && left <= 0}>
            {data.excusedToday ? t('routine.undoExcuse') : t('routine.excuseDay')}
          </Button>
        </styled.div>
      </Card>
      <Button variant="outline" icon={<Plus size={18} weight="light" aria-hidden />} onClick={() => setEditing('new')}>{t('routine.newHabit')}</Button>
      <AiInsightCard module="ROUTINE" />
      <AiSuggest module="ROUTINE" onSaved={() => void refresh()} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('routine.newHabit') : t('routine.editHabit')}>
        {editing !== null && <HabitForm habit={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </styled.div>
  )
}
