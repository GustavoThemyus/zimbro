import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClockCounterClockwise, Plus, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ApiError, api } from '../../lib/api'
import type { BjjType, SessionKind, TrExercise, TrHistory, TrResult, TrSession } from '../../lib/types'
import { Button, Card, Chip, ChoiceGroup, EmptyState, Eyebrow, Field, Input, Muted, NativeSelect, SkeletonRows } from '../../components/ui'
import { TwoCol } from '../../components/layout/TwoCol'
import { parseNum, shiftDay, todayIso, useExercises, useOverview, useRefresh, useRoutines } from './common'
import { MuscleEditorSheet, MuscleThumb } from './MuscleEditor'
import { useTechniques } from './TechniquesTab'
import { RestCard, WeekCard } from './WeekBits'
import { restToday } from './trainingMath'

interface Row { exercise: string; sets: { reps: string; weight: string }[] }

export function LogTab({ onResult }: { onResult: (r: TrResult) => void }) {
  const { t } = useTranslation()
  const routines = useRoutines().data ?? []
  const known = useExercises().data ?? []
  const refresh = useRefresh()
  const [kind, setKind] = useState<SessionKind>('STRENGTH')
  const [day, setDay] = useState(todayIso())
  const [routineId, setRoutineId] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [newEx, setNewEx] = useState('')
  const newExRef = useRef<HTMLInputElement>(null)
  const [bjj, setBjj] = useState<BjjType>('TECHNIQUE')
  const [minutes, setMinutes] = useState('')
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const techniques = useTechniques().data ?? []
  const [drilled, setDrilled] = useState<string[]>([])
  const [muscleEx, setMuscleEx] = useState<TrExercise | null>(null)
  const overview = useOverview().data
  const [trainAnyway, setTrainAnyway] = useState(false)
  const resting = !!overview && !trainAnyway && restToday(overview.week, overview.settings.weeklyGoal, overview.weekDays, overview.recent[0]?.day ?? null, overview.today)
  const knownEx = (n: string) => known.find((k) => k.name.toLowerCase() === n.toLowerCase())

  const pickRoutine = async (id: string) => {
    setRoutineId(id)
    const r = routines.find((x) => x.id === id)
    if (!r) return setRows([])
    // start each exercise from what was lifted last time
    const next = await Promise.all(r.exercises.map(async (e): Promise<Row> => {
      try {
        const h = await api<TrHistory>(`/api/training/exercises/${e.id}/history`)
        return { exercise: e.name, sets: h.lastSets.length ? h.lastSets.map((s) => ({ reps: String(s.reps), weight: String(s.weight) })) : [{ reps: '', weight: '' }] }
      } catch { return { exercise: e.name, sets: [{ reps: '', weight: '' }] } }
    }))
    setRows(next)
  }
  const addExercise = () => {
    const n = newEx.trim()
    if (!n || rows.some((r) => r.exercise.toLowerCase() === n.toLowerCase())) return setNewEx('')
    setRows([...rows, { exercise: n, sets: [{ reps: '', weight: '' }] }]); setNewEx('')
    newExRef.current?.focus()
  }
  const patchSet = (ri: number, si: number, key: 'reps' | 'weight', v: string) =>
    setRows(rows.map((r, i) => (i !== ri ? r : { ...r, sets: r.sets.map((s, j) => (j !== si ? s : { ...s, [key]: v })) })))

  const save = async () => {
    setError(null)
    const sets: { exercise: string; reps: number; weight: number }[] = []
    if (kind === 'STRENGTH') {
      for (const r of rows) for (const s of r.sets) {
        if (!s.reps.trim() && !s.weight.trim()) continue
        const reps = parseNum(s.reps), weight = parseNum(s.weight)
        if (reps === null || !Number.isInteger(reps) || reps < 1 || weight === null || weight < 0) return setError(t('training.invalidSet', { exercise: r.exercise }))
        sets.push({ exercise: r.exercise, reps, weight })
      }
      if (!sets.length) return setError(t('training.noSets'))
    }
    const dur = minutes.trim() ? parseNum(minutes) : null
    if (minutes.trim() && (dur === null || dur < 1)) return setError(t('training.invalidMinutes'))
    setBusy(true)
    try {
      const r = await api<TrResult>('/api/training/sessions', { method: 'POST', json: {
        day, kind, routineId: kind === 'STRENGTH' && routineId ? routineId : null, name: kind === 'OTHER' ? name : (routines.find((x) => x.id === routineId)?.name ?? ''),
        durationMin: dur, bjjType: kind === 'BJJ' ? bjj : null, notes, sets, techniqueIds: kind === 'BJJ' ? drilled : [] } })
      await refresh(); onResult(r)
      setRows([]); setRoutineId(''); setNotes(''); setMinutes(''); setName(''); setDrilled([])
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) } finally { setBusy(false) }
  }

  return (
    <TwoCol main={<>
      {overview && <WeekCard data={overview} />}
      {resting ? <RestCard goalMet={overview!.weekDays >= overview!.settings.weeklyGoal} onTrain={() => setTrainAnyway(true)} /> : (
      <Card>
        <styled.div display="flex" flexDirection="column" gap="4">
          <Field group label={t('training.kind')}>
            <ChoiceGroup<SessionKind> label={t('training.kind')} value={kind} onChange={setKind}
              options={[{ value: 'STRENGTH', label: t('training.kinds.STRENGTH') }, { value: 'BJJ', label: t('training.kinds.BJJ') }, { value: 'OTHER', label: t('training.kinds.OTHER') }]} />
          </Field>
          <Field label={t('training.day')}><Input type="date" value={day} min={shiftDay(todayIso(), -7)} max={todayIso()} onChange={(e) => setDay(e.target.value)} /></Field>
          {kind === 'STRENGTH' && (
            <>
              <Field label={t('training.routine')}>
                <NativeSelect value={routineId} onChange={(e) => pickRoutine(e.target.value)}>
                  <option value="">{t('training.freeWorkout')}</option>
                  {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </NativeSelect>
              </Field>
              {rows.map((r, ri) => (
                <styled.div key={r.exercise} display="flex" flexDirection="column" gap="2">
                  <styled.div display="flex" alignItems="center" justifyContent="space-between">
                    <styled.div display="flex" alignItems="center" gap="1" ml={knownEx(r.exercise) ? '-2' : '0'}>
                      {knownEx(r.exercise) && <MuscleThumb exercise={knownEx(r.exercise)!} onOpen={() => setMuscleEx(knownEx(r.exercise)!)} size={20} />}
                      <Eyebrow>{t('training.exerciseN', { n: ri + 1 })} {r.exercise}</Eyebrow>
                    </styled.div>
                    <styled.button type="button" aria-label={`${t('training.removeExercise')} ${ri + 1}: ${r.exercise}`} onClick={() => setRows(rows.filter((_, i) => i !== ri))} bg="transparent" borderWidth="0" cursor="pointer" color="muted"><Trash size={20} weight="light" aria-hidden /></styled.button>
                  </styled.div>
                  {r.sets.map((s, si) => (
                    <styled.div key={si} display="grid" gridTemplateColumns="28px 1fr 1fr" gap="2" alignItems="center">
                      <Muted fontSize="12px">{si + 1}</Muted>
                      <Input inputMode="numeric" aria-label={t('training.reps')} placeholder={t('training.reps')} value={s.reps} onChange={(e) => patchSet(ri, si, 'reps', e.target.value)} />
                      <Input inputMode="decimal" aria-label={t('training.weight')} placeholder={t('training.weight')} value={s.weight} onChange={(e) => patchSet(ri, si, 'weight', e.target.value)} />
                    </styled.div>
                  ))}
                  <styled.div><Button size="sm" variant="outline" icon={<Plus size={20} weight="light" aria-hidden />}
                    onClick={() => setRows(rows.map((x, i) => (i !== ri ? x : { ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] ?? { reps: '', weight: '' }) }] })))}>{t('training.addSet')}</Button></styled.div>
                </styled.div>
              ))}
              <styled.div display="grid" gridTemplateColumns={{ base: '1fr auto', md: 'auto 1fr auto' }} gap="2" alignItems="center">
                <styled.label htmlFor="tr-new-exercise" fontSize="sm" fontWeight="medium" whiteSpace="nowrap" gridColumn={{ base: '1 / -1', md: 'auto' }}>{t('training.exerciseN', { n: rows.length + 1 })}</styled.label>
                <Input ref={newExRef} id="tr-new-exercise" list="tr-exercises" enterKeyHint="next" autoComplete="off" placeholder={t('training.exerciseName')}
                  aria-label={`${t('training.exerciseN', { n: rows.length + 1 })} ${t('training.exerciseName')}`} value={newEx} onChange={(e) => setNewEx(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addExercise() } }} />
                <datalist id="tr-exercises">{known.map((k) => <option key={k.id} value={k.name} />)}</datalist>
                <Button variant="outline" icon={<Plus size={20} weight="light" aria-hidden />} onClick={addExercise}>{t('training.addExercise')}</Button>
              </styled.div>
            </>
          )}
          {kind === 'BJJ' && (
            <Field label={t('training.bjjType')}>
              <NativeSelect value={bjj} onChange={(e) => setBjj(e.target.value as BjjType)}>
                {(['TECHNIQUE', 'SPARRING', 'COMPETITION', 'OPEN_MAT'] as const).map((b) => <option key={b} value={b}>{t(`training.bjj.${b}`)}</option>)}
              </NativeSelect>
            </Field>
          )}
          {kind === 'BJJ' && techniques.length > 0 && (
            <Field group label={t('training.tech.drilled')} hint={t('training.tech.drilledHint')}>
              <styled.div display="flex" flexWrap="wrap" gap="2">
                {[...techniques].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
                  <Chip key={x.id} ball active={drilled.includes(x.id)} onClick={() => setDrilled((d) => d.includes(x.id) ? d.filter((i) => i !== x.id) : [...d, x.id])}>{x.name}</Chip>
                ))}
              </styled.div>
            </Field>
          )}
          {kind === 'OTHER' && <Field label={t('training.activity')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>}
          <Field label={t('training.minutes')}><Input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="60" /></Field>
          {kind !== 'STRENGTH' && <Field label={t('training.notes')}><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} /></Field>}
          {error && <Muted role="alert" color="negative">{error}</Muted>}
          <Button variant="solid" onClick={save} disabled={busy}>{t('training.save')}</Button>
        </styled.div>
      </Card>
      )}
    </>} aside={<><RecentSessions /><MuscleEditorSheet exercise={muscleEx} onClose={() => setMuscleEx(null)} /></>} />
  )
}

/** Beside the form on wide screens (below it on phones): what was logged lately, so the space is useful. */
function RecentSessions() {
  const { t, i18n } = useTranslation()
  const { data } = useOverview()
  const fmt = (d: string) => new Intl.DateTimeFormat(i18n.language, { day: '2-digit', month: 'short' }).format(new Date(`${d}T12:00:00`))
  const label = (x: TrSession) => x.kind === 'BJJ' ? `${t('training.kinds.BJJ')}${x.bjjType ? ` · ${t(`training.bjj.${x.bjjType}`)}` : ''}` : (x.name || t(`training.kinds.${x.kind}`))
  const items = (data?.recent ?? []).slice(0, 5)
  return (
    <Card>
      <Eyebrow mb="2">{t('training.recent')}</Eyebrow>
      {!data ? <SkeletonRows n={3} end="none" /> : items.length === 0 ? <EmptyState icon={ClockCounterClockwise}>{t('training.recentEmpty')}</EmptyState> : items.map((x, i) => (
        <styled.div key={x.id} display="flex" alignItems="center" gap="3" py="2.5" style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
          <styled.div flex="1" minW="0">
            <styled.p fontSize="15px" fontWeight="500" truncate>{label(x)}</styled.p>
            <Muted fontSize="12px">{fmt(x.day)}{x.durationMin ? ` · ${x.durationMin} min` : ''}</Muted>
          </styled.div>
        </styled.div>
      ))}
    </Card>
  )
}
