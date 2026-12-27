import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Heart, Plus, Star, Trash, Target } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { RadarChart } from '../../components/charts/Charts'
import { ListSkeleton } from '../../components/skeletons'
import { useConfirm } from '../../components/ui/Confirm'
import { api, ApiError } from '../../lib/api'
import { optimistic, without } from '../../lib/optimistic'
import type { TechPosition, Technique } from '../../lib/types'
import { Badge, Button, ButtonRow, Card, Chip, EmptyState, Eyebrow, Field, Input, Muted, NativeSelect, Sheet } from '../../components/ui'

export const POSITIONS: TechPosition[] = ['GUARD', 'PASSING', 'SWEEP', 'SUBMISSION', 'DEFENSE', 'TAKEDOWN', 'MOUNT', 'BACK', 'OTHER']
const KEY = ['training', 'techniques']
export const useTechniques = () => useQuery({ queryKey: KEY, queryFn: () => api<Technique[]>('/api/training/techniques') })
type Sort = 'mastery' | 'affinity' | 'stale' | 'name'

const daysSince = (iso: string | null) => iso === null ? null : Math.max(0, Math.round((Date.now() - new Date(`${iso}T12:00:00`).getTime()) / 86_400_000))

/** Mastery as five stripes, like the tape on a belt: filled up to the level. */
function Stripes({ n, label }: { n: number; label: string }) {
  return (
    <styled.span role="img" aria-label={label} display="inline-flex" gap="2px">
      {[1, 2, 3, 4, 5].map((i) => (
        <styled.span key={i} w="5px" h="14px" borderRadius="1.5px" style={{ background: i <= n ? 'var(--mod-training)' : 'var(--colors-hairline-strong)' }} />
      ))}
    </styled.span>
  )
}

/** Five big buttons (44px) to pick a 1–5 level; the level's name shows below. */
function LevelPicker({ value, onChange, icon: Icon, label, names, hint }: { value: number; onChange: (n: number) => void; icon: typeof Star; label: string; names: (n: number) => string; hint: string }) {
  const { t } = useTranslation()
  return (
    <Field group label={label} hint={hint}>
      <styled.div display="flex" alignItems="center" gap="1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <styled.button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${names(n)} (${t('training.tech.starOf', { n })})`} onClick={() => onChange(n)}
            minW="44px" minH="44px" display="inline-flex" alignItems="center" justifyContent="center" bg="transparent" borderWidth="0" cursor="pointer" borderRadius="control"
            style={{ color: n <= value ? 'var(--accent)' : 'var(--colors-hairline-strong)' }}>
            <Icon size={26} weight={n <= value ? 'fill' : 'light'} aria-hidden />
          </styled.button>
        ))}
        <styled.span fontSize="14px" fontWeight="500" ml="2">{names(value)}</styled.span>
      </styled.div>
    </Field>
  )
}

function TechniqueForm({ tech, onDone }: { tech: Technique | null; onDone: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [name, setName] = useState(tech?.name ?? '')
  const [position, setPosition] = useState<TechPosition>(tech?.position ?? 'GUARD')
  const [mastery, setMastery] = useState(tech?.mastery ?? 1)
  const [affinity, setAffinity] = useState(tech?.affinity ?? 3)
  const [notes, setNotes] = useState(tech?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  async function save() {
    if (!name.trim()) return setError(t('training.nameRequired'))
    try {
      await api(tech ? `/api/training/techniques/${tech.id}` : '/api/training/techniques', { method: tech ? 'PUT' : 'POST', json: { name: name.trim(), position, mastery, affinity, notes } })
      void qc.invalidateQueries({ queryKey: KEY }); onDone()
    } catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  async function remove() {
    if (!tech || !(await confirm(t('training.tech.deleteConfirm')))) return
    onDone()
    if (await optimistic(qc, [without(KEY, tech.id)], () => api(`/api/training/techniques/${tech.id}`, { method: 'DELETE' }).then(() => true))) void qc.invalidateQueries({ queryKey: KEY })
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('training.tech.name')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus={!tech} placeholder="Triângulo da guarda fechada" /></Field>
      <Field label={t('training.tech.position')}>
        <NativeSelect value={position} onChange={(e) => setPosition(e.target.value as TechPosition)}>
          {POSITIONS.map((p) => <option key={p} value={p}>{t(`training.tech.positions.${p}`)}</option>)}
        </NativeSelect>
      </Field>
      <LevelPicker value={mastery} onChange={setMastery} icon={Star} label={t('training.tech.mastery')} hint={t('training.tech.masteryHint')} names={(n) => t(`training.tech.masteryLevels.${n}`)} />
      <LevelPicker value={affinity} onChange={setAffinity} icon={Heart} label={t('training.tech.affinity')} hint={t('training.tech.affinityHint')} names={(n) => t(`training.tech.affinityLevels.${n}`)} />
      <Field label={t('routine.notes')}><Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={() => void save()}>{t('finance.save')}</Button>
        {tech && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void remove()}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}

export function TechniquesTab() {
  const { t } = useTranslation()
  const { data } = useTechniques()
  const [filter, setFilter] = useState<TechPosition | 'ALL'>('ALL')
  const [sort, setSort] = useState<Sort>('mastery')
  const [editing, setEditing] = useState<Technique | 'new' | null>(null)
  const list = useMemo(() => {
    const items = (data ?? []).filter((x) => filter === 'ALL' || x.position === filter)
    const stale = (x: Technique) => daysSince(x.lastDrilledOn) ?? Number.MAX_SAFE_INTEGER
    const by: Record<Sort, (a: Technique, b: Technique) => number> = {
      mastery: (a, b) => b.mastery - a.mastery || b.affinity - a.affinity,
      affinity: (a, b) => b.affinity - a.affinity || b.mastery - a.mastery,
      stale: (a, b) => stale(b) - stale(a),
      name: () => 0,
    }
    return [...items].sort((a, b) => by[sort](a, b) || a.name.localeCompare(b.name))
  }, [data, filter, sort])
  if (!data) return <ListSkeleton rows={4} aside />

  const present = POSITIONS.filter((p) => data.some((x) => x.position === p))
  const when = (x: Technique) => { const d = daysSince(x.lastDrilledOn); return d === null ? t('training.tech.never') : d === 0 ? t('training.tech.today') : t('training.tech.daysAgo', { count: d }) }
  // average mastery per position that has techniques
  const axes = present.map((p) => { const xs = data.filter((x) => x.position === p); return { label: t(`training.tech.positions.${p}`), value: xs.reduce((s, x) => s + x.mastery, 0) / xs.length } })
  const review = [...data].filter((x) => (daysSince(x.lastDrilledOn) ?? 999) >= 21).sort((a, b) => (daysSince(b.lastDrilledOn) ?? 999) - (daysSince(a.lastDrilledOn) ?? 999)).slice(0, 4)

  return (
    <>
      <TwoCol main={
        <styled.div display="flex" flexDirection="column" gap="4">
          <Card>
            <styled.div display="flex" alignItems="center" justifyContent="space-between" gap="3" mb="3" flexWrap="wrap">
              <styled.div display="flex" alignItems="center" gap="2"><Eyebrow>{t('training.tech.title')}</Eyebrow>{data.length > 0 && <Badge tone="muted">{data.length}</Badge>}</styled.div>
              {data.length > 1 && (
                <styled.div w={{ base: 'full', sm: '220px' }}>
                  <NativeSelect aria-label={t('training.tech.sort')} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    {(['mastery', 'affinity', 'stale', 'name'] as const).map((s) => <option key={s} value={s}>{t(`training.tech.sortBy.${s}`)}</option>)}
                  </NativeSelect>
                </styled.div>
              )}
            </styled.div>
            {present.length > 1 && (
              <styled.div display="flex" flexWrap="wrap" gap="2" mb="2" role="radiogroup" aria-label={t('training.tech.position')}>
                {(['ALL', ...present] as const).map((p) => (
                  <Chip key={p} mark="radio" role="radio" aria-checked={filter === p} active={filter === p} onClick={() => setFilter(p)} flexShrink={0}>
                    {p === 'ALL' ? t('training.tech.all') : t(`training.tech.positions.${p}`)}
                  </Chip>
                ))}
              </styled.div>
            )}
            {data.length === 0 ? <EmptyState icon={Target}>{t('training.tech.empty')}</EmptyState> : list.map((x, i) => (
              <styled.button key={x.id} type="button" onClick={() => setEditing(x)} className="edge-row" display="flex" alignItems="center" gap="3" w="calc(100% + 24px)" mx="-3" px="3" py="3" borderRadius="control" textAlign="left" bg="transparent" borderWidth="0" color="inherit" cursor="pointer"
                style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                <styled.span flex="1" minW="0">
                  <styled.span display="block" fontSize="15px" fontWeight="500" truncate>{x.name}</styled.span>
                  <styled.span display="block" fontSize="12px" color="muted" mt="0.5" truncate>
                    {t(`training.tech.positions.${x.position}`)} · {t(`training.tech.masteryLevels.${x.mastery}`)} · {when(x)}
                  </styled.span>
                </styled.span>
                <styled.span display="flex" flexDirection="column" alignItems="flex-end" gap="1.5" flexShrink={0}>
                  <Stripes n={x.mastery} label={`${t('training.tech.mastery')}: ${t(`training.tech.masteryLevels.${x.mastery}`)}`} />
                  <styled.span display="inline-flex" alignItems="center" gap="1" fontSize="12px" color="muted" aria-label={`${t('training.tech.affinity')}: ${t(`training.tech.affinityLevels.${x.affinity}`)}`}>
                    <Heart size={12} weight="fill" aria-hidden style={{ color: 'var(--accent)' }} />{x.affinity}/5
                  </styled.span>
                </styled.span>
              </styled.button>
            ))}
          </Card>
          <Button variant="solid" alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }} icon={<Plus size={20} weight="bold" aria-hidden />} onClick={() => setEditing('new')}>{t('training.tech.new')}</Button>
        </styled.div>
      } aside={data.length > 0 ? <>
        <Card>
          <Eyebrow dash mb="2">{t('training.tech.radar')}</Eyebrow>
          {axes.length >= 3
            ? <RadarChart label={t('training.tech.radar')} axes={axes} max={5} maxSize={280} color="var(--mod-training)" format={(v) => t(`training.tech.masteryLevels.${Math.max(1, Math.round(v))}`)} />
            : <Muted fontSize="13px">{t('training.tech.radarHint')}</Muted>}
        </Card>
        <Card>
          <Eyebrow mb="1">{t('training.tech.review')}</Eyebrow>
          {review.length === 0 ? <Muted fontSize="13px" py="2">{t('training.tech.reviewEmpty')}</Muted> : review.map((x, i) => (
            <styled.button key={x.id} type="button" onClick={() => setEditing(x)} className="edge-row" display="flex" justifyContent="space-between" alignItems="center" gap="3" w="calc(100% + 24px)" mx="-3" px="3" py="2.5" borderRadius="control" bg="transparent" borderWidth="0" color="inherit" cursor="pointer" textAlign="left"
              style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
              <styled.span fontSize="14px" truncate>{x.name}</styled.span>
              <Muted fontSize="12px" flexShrink={0}>{when(x)}</Muted>
            </styled.button>
          ))}
        </Card>
      </> : undefined} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('training.tech.new') : t('training.tech.edit')}>
        {editing !== null && <TechniqueForm tech={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  )
}
