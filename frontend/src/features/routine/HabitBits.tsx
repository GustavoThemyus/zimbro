import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Fire, Images, PencilSimpleLine, Plant, ShieldCheck, Trash } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { BarChart } from '../../components/charts/Charts'
import { PictureGallery, pictureByKey, readyPictureUrl } from '../../components/goal-picture'
import { Badge, Button, ButtonRow, Card, Chip, Eyebrow, IconRing, Muted, Toggle } from '../../components/ui'
import { api } from '../../lib/api'
import type { DayCell, HabitToday } from '../../lib/types'
import { WEEKDAY_KEYS, habitIcon } from './common'
import { FORMED_DAYS, weekCompare } from './gridMath'
import { STARTERS } from './starters'

/** A habit's optional cover: one of the ready-made pictures (no upload; habits stay light). */
export function HabitCoverField({ value, onChange }: { value: string | null; onChange: (key: string | null) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const ready = pictureByKey(value)
  return (
    <styled.div display="flex" flexDirection="column" gap="3">
      {ready && <img className="habit-cover-preview" src={readyPictureUrl(ready.key)} alt="" />}
      {ready && (
        <Muted fontSize="12px">
          {t('picture.credit')} <a href={`https://unsplash.com/photos/${ready.photo}`} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>@{ready.author}</a> · Unsplash
        </Muted>
      )}
      <ButtonRow>
        <Button variant="outline" size="sm" icon={<Images size={18} weight="light" aria-hidden />} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {ready ? t('routine.cover.change') : t('routine.cover.pick')}
        </Button>
        {ready && <Button variant="outline" size="sm" icon={<Trash size={18} weight="light" aria-hidden />} onClick={() => onChange(null)}>{t('picture.remove')}</Button>}
      </ButtonRow>
      {open && <PictureGallery selected={value} initial={ready?.theme} onPick={(k) => { onChange(k); setOpen(false) }} />}
    </styled.div>
  )
}

/** "12/66" towards a formed habit, or "Formado" once it gets there. */
export function FormedMark({ total }: { total: number }) {
  const { t } = useTranslation()
  if (total >= FORMED_DAYS) return <styled.span display="inline-flex" alignItems="center" gap="1" color="positive"><Check size={14} weight="bold" aria-hidden />{t('routine.formed')}</styled.span>
  return <span title={t('routine.formedHint')}>{t('routine.ofFormed', { n: total, of: FORMED_DAYS })}</span>
}

/**
 * The next open habit, large: its cover (when it has one), what it is, and two clear actions.
 * "Pular" spends a wildcard, so it says how many are left.
 */
export function FocusHabit({ h, wildcardsLeft, onDone, onSkip, onOpen }: {
  h: HabitToday; wildcardsLeft: number; onDone: () => void; onSkip: () => void; onOpen: () => void
}) {
  const { t } = useTranslation()
  const cover = pictureByKey(h.habit.image)
  const I = habitIcon(h.habit.icon)
  return (
    <section className="habit-focus" aria-label={t('routine.focus.label')}>
      {cover && <div className="habit-focus-media"><img className="habit-focus-img" src={readyPictureUrl(cover.key)} alt="" /></div>}
      <div className="habit-focus-body">
        <styled.div display="flex" alignItems="center" gap="3">
          {!cover && <IconRing icon={I} size={40} color={h.habit.color} />}
          <styled.button type="button" onClick={onDone} title={t('routine.markDone')} bg="transparent" borderWidth="0" p="0" cursor="pointer" color="inherit" textAlign="left" minW="0" flex="1"
            _focusVisible={{ outline: '1px solid var(--focus)' }}>
            <styled.span display="block" fontSize="12px" color="muted">{t('routine.focus.next')}</styled.span>
            <styled.span display="block" fontSize="18px" fontWeight="600" letterSpacing="-0.01em" lineClamp="2">{h.habit.name}</styled.span>
          </styled.button>
          <Button variant="outline" size="sm" onClick={onOpen} icon={<PencilSimpleLine size={16} weight="light" aria-hidden />} aria-label={`${t('routine.editHabit')}: ${h.habit.name}`}>{t('routine.edit')}</Button>
        </styled.div>
        <styled.p display="flex" flexWrap="wrap" alignItems="center" gap="3" fontSize="12px" color="muted" fontVariantNumeric="tabular-nums">
          <span>{t(`routine.freq.${h.habit.frequency}`)}</span>
          {h.streak > 0 && <styled.span display="inline-flex" alignItems="center" gap="1"><Fire size={14} weight="fill" aria-hidden style={{ color: 'var(--warning)' }} />{t('goals.streak', { count: h.streak })}</styled.span>}
          {h.habit.challenge && <FormedMark total={h.doneTotal} />}
        </styled.p>
        <styled.div display="grid" gridTemplateColumns="1fr 1fr" gap="2">
          <Button variant="solid" onClick={onDone} icon={<Check size={18} weight="bold" aria-hidden />}>{t('routine.focus.done')}</Button>
          <Button variant="outline" onClick={onSkip} disabled={wildcardsLeft <= 0} icon={<ShieldCheck size={18} weight="light" aria-hidden />}>
            {t('routine.focus.skip', { count: wildcardsLeft, left: wildcardsLeft })}
          </Button>
        </styled.div>
      </div>
    </section>
  )
}

/** Habits done each day this week against last week, and the change over the same days so far. */
export function WeekCompareCard({ week, lastWeek }: { week: DayCell[]; lastWeek: DayCell[] }) {
  const { t } = useTranslation()
  if (week.length !== 7 || lastWeek.length !== 7) return null
  const c = weekCompare(week, lastWeek)
  if (c.now === 0 && c.before === 0) return null
  const tone = c.pct === null ? 'muted' : c.pct > 0 ? 'positive' : c.pct < 0 ? 'negative' : 'muted'
  return (
    <Card>
      <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="2" mb="2">
        <Eyebrow>{t('routine.compare.title')}</Eyebrow>
        {c.pct !== null && <Badge tone={tone}>{t('routine.compare.pct', { pct: `${c.pct > 0 ? '+' : ''}${c.pct}` })}</Badge>}
      </styled.div>
      <BarChart label={t('routine.compare.title')} height={120} labels={WEEKDAY_KEYS.map((k) => t(`routine.weekday.${k}`))}
        series={[{ key: 'last', label: t('routine.compare.last'), color: 'var(--colors-gray-7, #555)' }, { key: 'now', label: t('routine.compare.now'), color: 'var(--mod-routine)' }]}
        format={(v) => (Number.isInteger(v) ? String(v) : '')} tipFormat={(v) => String(v)}
        values={[lastWeek.map((d) => d.doneAny), week.map((d, i) => (i <= week.findIndex((x) => x.today) ? d.doneAny : 0))]} />
      <Muted fontSize="12px" mt="2">{t('routine.compare.line', { count: c.now, before: c.before })}</Muted>
    </Card>
  )
}


/** An empty Rotina: pick from eight starter habits, each with its cover, and add them in one go. */
export function StarterPack({ onAdded }: { onAdded: () => void }) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<string[]>(STARTERS.map((s) => s.key))
  const [photos, setPhotos] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const add = async () => {
    setBusy(true); setError(null)
    try {
      for (const s of STARTERS.filter((x) => picked.includes(x.key))) {
        await api('/api/routine/habits', { method: 'POST', json: {
          name: t(`routine.starter.${s.key}`), icon: s.icon, color: s.color, frequency: s.frequency, weekdays: s.frequency === 'WEEKDAYS' ? '1111100' : '1111111',
          timesPerWeek: 3, shift: s.shift, image: photos ? s.image : null,
        } })
      }
      onAdded()
    } catch { setError(t('auth.errors.network')) } finally { setBusy(false) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="3" mt="3">
      <div>
        <styled.p fontSize="16px" fontWeight="600" display="flex" alignItems="center" gap="2"><Plant size={20} weight="light" aria-hidden />{t('routine.starter.title')}</styled.p>
        <Muted fontSize="13px" mt="1">{t('routine.starter.help')}</Muted>
      </div>
      <div className="starter-grid" role="group" aria-label={t('routine.starter.title')}>
        {STARTERS.map((s) => {
          const on = picked.includes(s.key)
          return (
            <button key={s.key} type="button" className="starter-tile" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((k) => k !== s.key) : [...p, s.key]))}>
              <img src={readyPictureUrl(s.image)} alt="" loading="lazy" decoding="async" />
              <span className="starter-tile-name">{t(`routine.starter.${s.key}`)}</span>
              <span className="starter-tile-mark" aria-hidden>{on && <Check size={14} weight="bold" />}</span>
            </button>
          )
        })}
      </div>
      <Toggle checked={photos} onChange={setPhotos} label={t('routine.starter.photos')} />
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <styled.div display="flex" gap="2" flexWrap="wrap" alignItems="center">
        <Button variant="solid" onClick={add} disabled={busy || picked.length === 0}>{t('routine.starter.add', { count: picked.length })}</Button>
        <Chip onClick={() => setPicked(picked.length ? [] : STARTERS.map((s) => s.key))}>{picked.length ? t('routine.starter.none') : t('routine.starter.all')}</Chip>
      </styled.div>
    </styled.div>
  )
}
