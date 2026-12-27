import { ArrowCounterClockwise, BookOpenText, Check, HandsPraying, PencilSimpleLine, Plus } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { GridSkeleton, ListSkeleton } from '../../components/skeletons'
import { Badge, Button, ButtonRow, Card, Chip, ChoiceGroup, EmptyState, Field, Input, Muted, Sheet, Textarea } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { api, ApiError } from '../../lib/api'
import { optimistic } from '../../lib/optimistic'
import type { FinReward, Prayer, PrayerCollection, PrayerKind, PrayResult } from '../../lib/types'
import { loadPack, type PackItem } from './packTypes'
import { beadState, prayerLines } from './prayerMath'
import { PRAYERS_KEY as KEY, usePrayers } from './usePrayers'

const KINDS: PrayerKind[] = ['PRAYER', 'NOVENA', 'LITANY']
type Filter = 'ALL' | PrayerKind

/** Rotina > Oração: the person's own collection of prayers, novenas and litanies, to read and pray without a book at hand. */
export function PrayerTab({ onReward }: { onReward: (r: FinReward) => void }) {
  const { t } = useTranslation()
  const { data, isLoading } = usePrayers()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<Prayer | 'new' | null>(null)
  const [pack, setPack] = useState(false)
  if (isLoading || !data) return <GridSkeleton cards={4} h="96px" />
  const all = data.prayers
  const shown = filter === 'ALL' ? all : all.filter((p) => p.kind === filter)
  const current = all.find((p) => p.id === open) ?? null
  const prayedToday = all.filter((p) => p.prayedToday).length

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      {all.length === 0 ? (
        <Card display="flex" flexDirection="column" gap="5">
          <styled.div display="flex" alignItems="center" gap="3">
            <HandsPraying size={28} weight="light" aria-hidden style={{ color: 'var(--accent)' }} />
            <styled.h2 fontSize="18px" fontWeight="600">{t('prayer.empty.title')}</styled.h2>
          </styled.div>
          <Muted maxW="62ch" lineHeight="1.6">{t('prayer.empty.body')}</Muted>
          <ButtonRow gap="3" gridTemplateColumns={{ base: '1fr', sm: 'repeat(2, max-content)' }}>
            <Button variant="solid" onClick={() => setPack(true)}><BookOpenText size={18} weight="light" aria-hidden />{t('prayer.pack.open')}</Button>
            <Button variant="outline" onClick={() => setEditing('new')}><Plus size={18} weight="light" aria-hidden />{t('prayer.new')}</Button>
          </ButtonRow>
        </Card>
      ) : (
        <>
          <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" flexWrap="wrap">
            <ChoiceGroup<Filter> label={t('prayer.filter')} value={filter} onChange={setFilter}
              options={(['ALL', ...KINDS] as Filter[]).map((k) => ({ value: k, label: t(`prayer.filters.${k}`) }))} />
            <styled.div display="flex" gap="2">
              <Button variant="ghost" onClick={() => setPack(true)}><BookOpenText size={18} weight="light" aria-hidden />{t('prayer.pack.short')}</Button>
              <Button variant="outline" onClick={() => setEditing('new')}><Plus size={18} weight="light" aria-hidden />{t('prayer.new')}</Button>
            </styled.div>
          </styled.div>
          <Muted fontSize="13px">{t('prayer.todayCount', { count: prayedToday, total: all.length })}</Muted>
          {shown.length === 0 ? <EmptyState icon={HandsPraying}>{t('prayer.noneOfKind')}</EmptyState> : (
            <styled.ul display="grid" gridTemplateColumns={{ base: '1fr', md: '1fr 1fr' }} gap="3" listStyle="none" p="0" m="0">
              {shown.map((p) => <li key={p.id}><PrayerCard p={p} onOpen={() => setOpen(p.id)} /></li>)}
            </styled.ul>
          )}
        </>
      )}
      <Sheet open={!!current} onClose={() => setOpen(null)} title={current?.name ?? ''}>
        {current && <PraySheet p={current} onReward={onReward} onEdit={() => { setEditing(current); setOpen(null) }} />}
      </Sheet>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('prayer.new') : t('prayer.edit')}>
        {editing !== null && <PrayerForm prayer={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
      <Sheet open={pack} onClose={() => setPack(false)} title={t('prayer.pack.title')}>
        {pack && <PackPicker have={new Set(all.map((p) => p.packKey).filter((k): k is string => !!k))} onDone={() => setPack(false)} />}
      </Sheet>
    </styled.div>
  )
}

function PrayerCard({ p, onOpen }: { p: Prayer; onOpen: () => void }) {
  const { t } = useTranslation()
  const n = p.novena
  return (
    <styled.button type="button" onClick={onOpen} className="pr-card" data-prayed={p.prayedToday || undefined}
      w="full" textAlign="left" color="inherit" cursor="pointer" display="flex" gap="3" alignItems="flex-start">
      <span className="pr-mark" aria-hidden>{p.prayedToday ? <Check size={16} weight="bold" /> : <HandsPraying size={18} weight="light" />}</span>
      <styled.span flex="1" minW="0" display="flex" flexDirection="column" gap="1">
        <styled.span fontSize="16px" fontWeight="600" lineClamp="2" overflowWrap="anywhere">{p.name}</styled.span>
        {p.purpose && <styled.span fontSize="13px" color="muted" lineClamp="2">{p.purpose}</styled.span>}
        <styled.span display="flex" flexWrap="wrap" gap="2" mt="1">
          {p.kind !== 'PRAYER' && <Badge>{t(`prayer.kinds.${p.kind}`)}</Badge>}
          {p.prayedToday && <Badge tone="positive">{t('prayer.prayedToday')}</Badge>}
          {n && !n.finishedOn && <Badge tone={n.missed ? 'negative' : 'muted'}>{n.missed ? t('prayer.novena.missedShort') : t('prayer.novena.day', { day: n.dayNow, days: n.days })}</Badge>}
          {n?.finishedOn && <Badge tone="positive">{t('prayer.novena.finished')}</Badge>}
          {p.beads > 1 && <Badge>{t('prayer.beads', { count: p.beads })}</Badge>}
        </styled.span>
        {p.habits.length > 0 && <styled.span fontSize="12px" color="muted">{t('prayer.completes', { names: p.habits.map((h) => h.name).join(', ') })}</styled.span>}
      </styled.span>
    </styled.button>
  )
}

/** Reading the prayer: large clean text, a bead counter when it repeats, and "Rezei" for today. */
function PraySheet({ p, onReward, onEdit }: { p: Prayer; onReward: (r: FinReward) => void; onEdit: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [count, setCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string[]>([])
  const n = p.novena
  const gap = !!n && !n.finishedOn && n.missed
  const b = beadState(count, p.beads)
  const store = (next: Prayer) => qc.setQueryData<PrayerCollection>(KEY, (c) => c && { ...c, prayers: c.prayers.map((x) => x.id === next.id ? next : x) })

  // The mark flips in the same frame; the server's answer (novena day, linked habits, reward) lands right after.
  const pray = async (on: boolean) => {
    setError(null)
    const mark = (c: unknown) => { const col = c as PrayerCollection; return { ...col, prayers: col.prayers.map((x) => x.id === p.id ? { ...x, prayedToday: on } : x) } }
    let gapHit = false
    const r = await optimistic(qc, [{ key: KEY, apply: mark }], () => api<PrayResult>(`/api/prayers/${p.id}/pray`, { method: 'POST', json: { on } })
      .catch((e: unknown) => { gapHit = e instanceof ApiError && e.code === 'novena_gap'; throw e }))
    if (!r) { if (gapHit) void qc.invalidateQueries({ queryKey: KEY }); return }
    store(r.prayer)
    if (r.habitsDone.length > 0) {
      setDone(r.habitsDone); onReward(r.reward)
      void Promise.all([qc.invalidateQueries({ queryKey: ['routine', 'overview'] }), qc.invalidateQueries({ queryKey: ['gamification'] }), qc.invalidateQueries({ queryKey: ['achievements'] })])
    }
  }
  const novena = async (action: 'continue' | 'restart') => {
    setBusy(true); setError(null)
    try { store(await api<Prayer>(`/api/prayers/${p.id}/novena`, { method: 'POST', json: { action } })) }
    catch { setError(t('auth.errors.network')) } finally { setBusy(false) }
  }

  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      {(p.purpose || p.description) && (
        <div>
          {p.purpose && <styled.p fontSize="14px" fontWeight="500">{p.purpose}</styled.p>}
          {p.description && <Muted fontSize="13px" mt="1">{p.description}</Muted>}
        </div>
      )}
      {n && !n.finishedOn && !gap && <Muted fontSize="13px">{t('prayer.novena.progress', { day: n.dayNow, days: n.days })}</Muted>}
      {p.body ? (
        <div className="pr-text" lang={undefined}>
          {prayerLines(p.body).map((l, i) => l.kind === 'gap' ? <styled.span key={i} display="block" h="3" aria-hidden />
            : <p key={i} data-vr={l.kind === 'text' ? undefined : l.kind}>{l.kind !== 'text' && <b aria-hidden>{l.kind}.</b>}{l.text}</p>)}
        </div>
      ) : <Muted>{t('prayer.noText')}</Muted>}

      {p.beads > 1 && !p.prayedToday && (
        <styled.div display="flex" alignItems="center" gap="4" className="pr-beads">
          <button type="button" className="pr-bead-btn" onClick={() => setCount((c) => Math.min(p.beads, c + 1))} disabled={b.complete}
            aria-label={t('prayer.bead.next', { done: b.done, total: b.total })}>
            <span className="pr-bead-num">{b.inDecade}</span><span className="pr-bead-of">/{b.of}</span>
          </button>
          <styled.div flex="1" minW="0" display="flex" flexDirection="column" gap="2">
            {b.decade !== null && <styled.span fontSize="14px" fontWeight="600">{t('prayer.bead.decade', { n: b.decade, of: p.beads / 10 })}</styled.span>}
            <span className="pr-dots" aria-hidden>{Array.from({ length: b.of }, (_, i) => <i key={i} data-on={i < b.inDecade || undefined} />)}</span>
            <styled.span fontSize="12px" color="muted" aria-live="polite">{b.complete ? t('prayer.bead.complete') : t('prayer.bead.total', { done: b.done, total: b.total })}</styled.span>
          </styled.div>
          {count > 0 && <Button variant="ghost" size="sm" onClick={() => setCount(0)} aria-label={t('prayer.bead.reset')}><ArrowCounterClockwise size={18} weight="light" aria-hidden /></Button>}
        </styled.div>
      )}

      {gap && (
        <Card density="compact">
          <styled.p fontWeight="600">{t('prayer.novena.missedTitle')}</styled.p>
          <Muted fontSize="13px" mt="1" lineHeight="1.5">{t('prayer.novena.missedBody', { prayed: n.prayed, days: n.days })}</Muted>
          <ButtonRow mt="4">
            <Button variant="solid" disabled={busy} onClick={() => novena('continue')}>{t('prayer.novena.continue', { day: n.prayed + 1 })}</Button>
            <Button variant="outline" disabled={busy} onClick={() => novena('restart')}>{t('prayer.novena.restart')}</Button>
          </ButtonRow>
        </Card>
      )}
      {done.length > 0 && <Badge tone="positive">{t('prayer.habitDone', { names: done.join(', ') })}</Badge>}
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        {!gap && (p.prayedToday
          ? <Button variant="outline" disabled={busy} onClick={() => pray(false)}>{t('prayer.undo')}</Button>
          : <Button variant="solid" disabled={busy} onClick={() => pray(true)}><Check size={18} weight="bold" aria-hidden />{n && !n.finishedOn ? t('prayer.prayDay', { day: n.dayNow }) : t('prayer.pray')}</Button>)}
        <Button variant="ghost" onClick={onEdit}><PencilSimpleLine size={18} weight="light" aria-hidden />{t('prayer.edit')}</Button>
      </ButtonRow>
      {p.prayedToday && <Muted fontSize="12px">{p.habits.length > 0 ? t('prayer.undoHint') : t('prayer.prayedHint')}</Muted>}
    </styled.div>
  )
}

function PrayerForm({ prayer, onDone }: { prayer: Prayer | null; onDone: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [kind, setKind] = useState<PrayerKind>(prayer?.kind ?? 'PRAYER')
  const [name, setName] = useState(prayer?.name ?? '')
  const [purpose, setPurpose] = useState(prayer?.purpose ?? '')
  const [description, setDescription] = useState(prayer?.description ?? '')
  const [body, setBody] = useState(prayer?.body ?? '')
  const [beads, setBeads] = useState(String(prayer?.beads ?? 1))
  const [days, setDays] = useState(String(prayer?.days ?? 9))
  const [error, setError] = useState<string | null>(null)
  const save = async () => {
    if (!name.trim()) return setError(t('prayer.form.nameRequired'))
    const b = Number(beads), d = Number(days)
    if (!Number.isInteger(b) || b < 1 || b > 200) return setError(t('prayer.form.beadsRange'))
    if (kind === 'NOVENA' && (!Number.isInteger(d) || d < 2 || d > 60)) return setError(t('prayer.form.daysRange'))
    try {
      const json = { kind, name: name.trim(), purpose, description, body, beads: b, days: kind === 'NOVENA' ? d : (prayer?.days ?? 9), packKey: prayer?.packKey ?? null }
      await api(prayer ? `/api/prayers/${prayer.id}` : '/api/prayers', { method: prayer ? 'PUT' : 'POST', json })
      await qc.invalidateQueries({ queryKey: KEY }); onDone()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  const remove = async () => {
    if (!prayer || !(await confirm(t('prayer.form.deleteConfirm')))) return
    onDone()
    const id = prayer.id
    const ok = await optimistic(qc, [{ key: KEY, apply: (c) => { const col = c as PrayerCollection; return { ...col, prayers: col.prayers.filter((x) => x.id !== id) } } }],
      () => api(`/api/prayers/${id}`, { method: 'DELETE' }).then(() => true))
    if (ok) void qc.invalidateQueries({ queryKey: ['routine'] })
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field group label={t('prayer.form.kind')}>
        <ChoiceGroup<PrayerKind> label={t('prayer.form.kind')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`prayer.kinds.${k}`) }))} />
      </Field>
      <Field label={t('prayer.form.name')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
      <Field label={t('prayer.form.purpose')} hint={t('prayer.form.purposeHint')}><Input value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} /></Field>
      <Field label={t('prayer.form.description')}><Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} /></Field>
      <Field label={t('prayer.form.body')} hint={t('prayer.form.bodyHint')}><Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} maxLength={20000} /></Field>
      <styled.div display="grid" gridTemplateColumns={kind === 'NOVENA' ? '1fr 1fr' : '1fr'} gap="3">
        <Field label={t('prayer.form.beads')} hint={t('prayer.form.beadsHint')}><Input type="number" inputMode="numeric" min={1} max={200} value={beads} onChange={(e) => setBeads(e.target.value)} /></Field>
        {kind === 'NOVENA' && <Field label={t('prayer.form.days')}><Input type="number" inputMode="numeric" min={2} max={60} value={days} onChange={(e) => setDays(e.target.value)} /></Field>}
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={save}>{t('finance.save')}</Button>
        {prayer && <Button variant="outline" onClick={remove}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

/** The optional traditional pack: pick which to keep; ones already added are shown as such and never doubled. */
function PackPicker({ have, onDone }: { have: Set<string>; onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const [items, setItems] = useState<PackItem[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void loadPack(i18n.language).then((list) => { if (!live) return; setItems(list); setPicked(new Set(list.filter((x) => !have.has(x.key)).map((x) => x.key))) })
    return () => { live = false }
  }, [i18n.language]) // eslint-disable-line react-hooks/exhaustive-deps -- the pack is read once when the sheet opens
  if (!items) return <ListSkeleton />
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const add = async () => {
    setBusy(true); setError(null)
    try {
      for (const it of items.filter((x) => picked.has(x.key) && !have.has(x.key))) {
        await api('/api/prayers', { method: 'POST', json: { kind: it.kind, name: it.name, purpose: it.purpose, description: it.description, body: it.body, beads: it.beads, days: it.days, packKey: it.key } })
      }
      await qc.invalidateQueries({ queryKey: KEY }); onDone()
    } catch { setError(t('auth.errors.network')); await qc.invalidateQueries({ queryKey: KEY }) } finally { setBusy(false) }
  }
  const count = items.filter((x) => picked.has(x.key) && !have.has(x.key)).length
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Muted fontSize="13px">{t('prayer.pack.body')}</Muted>
      <styled.div display="flex" flexWrap="wrap" gap="2">
        {items.map((it) => have.has(it.key)
          ? <Chip key={it.key} disabled mark="check" active>{it.name}</Chip>
          : <Chip key={it.key} mark="check" active={picked.has(it.key)} onClick={() => toggle(it.key)} aria-pressed={picked.has(it.key)}>{it.name}</Chip>)}
      </styled.div>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" disabled={busy || count === 0} onClick={add}>{t('prayer.pack.add', { count })}</Button>
      </ButtonRow>
    </styled.div>
  )
}
