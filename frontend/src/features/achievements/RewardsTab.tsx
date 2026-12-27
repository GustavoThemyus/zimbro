import { Airplane, BookOpen, Coffee, FilmSlate, GameController, Gift, Hamburger, Heart, IceCream, MusicNotes, PencilSimple, Pizza, Plus, ShoppingBag, TShirt, Trash, type Icon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { TwoCol } from '../../components/layout/TwoCol'
import { ListSkeleton } from '../../components/skeletons'
import { Button, ButtonRow, Card, EmptyState, Eyebrow, Field, Input, Muted, Sheet } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { api, ApiError } from '../../lib/api'
import { useRewards } from '../../lib/progress'
import type { PersonalReward, RewardsState } from '../../lib/types'

export function RewardsTab() {
  const { t, i18n } = useTranslation()
  const { data } = useRewards()
  const qc = useQueryClient()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<PersonalReward | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!data) return <ListSkeleton rows={4} end="value" aside />
  const set = (s: RewardsState) => {
    qc.setQueryData(['rewards'], s)
    void qc.invalidateQueries({ queryKey: ['gamification'] })
    void qc.invalidateQueries({ queryKey: ['shop'] })
  }
  const active = data.rewards.filter((r) => !r.archived)
  const archived = data.rewards.filter((r) => r.archived)
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })

  async function redeem(r: PersonalReward) {
    setError(null)
    if (!(await confirm({ message: t('progress.rewards.redeemConfirm', { name: r.name, price: r.price }), confirmLabel: t('progress.rewards.redeem'), danger: false }))) return
    try { set(await api<RewardsState>(`/api/rewards/${r.id}/redeem`, { method: 'POST' })) }
    catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }

  const row = (r: PersonalReward, i: number) => {
    const I = rewardIcon(r.icon)
    const short = r.price - data.tokens
    return (
      <styled.div key={r.id} display="flex" alignItems="center" gap="3" minH="64px" py="2" style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
        <I size={28} weight="light" aria-hidden style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <styled.div flex="1" minW="0">
          <styled.p fontSize="15px" fontWeight="500" truncate>{r.name}</styled.p>
          <Muted fontSize="13px" fontVariantNumeric="tabular-nums">{r.price} {t('progress.tokens')}</Muted>
        </styled.div>
        <styled.button type="button" aria-label={t('progress.rewards.edit')} onClick={() => setEditing(r)} className="btn-ghost"
          w="44px" h="44px" display="flex" alignItems="center" justifyContent="center" borderRadius="pill" bg="transparent" borderWidth="0" color="muted" cursor="pointer">
          <PencilSimple size={18} weight="light" aria-hidden />
        </styled.button>
        {!r.archived && (
          <Button variant="solid" onClick={() => void redeem(r)} disabled={short > 0} title={short > 0 ? t('progress.notEnough', { n: short }) : undefined}>
            {t('progress.rewards.redeem')}
          </Button>
        )}
      </styled.div>
    )
  }

  return (
    <>
      <TwoCol
        main={
          <styled.div display="flex" flexDirection="column" gap="4">
            <Card>
              {active.length === 0
                ? <EmptyState icon={Gift}>{t('progress.rewards.empty')}</EmptyState>
                : active.map(row)}
              {error && <Muted role="alert" color="negative" mt="2">{error}</Muted>}
            </Card>
            <Button variant="outline" icon={<Plus size={20} weight="light" aria-hidden />} onClick={() => setEditing('new')} alignSelf={{ lg: 'flex-start' }} minW={{ lg: '240px' }}>
              {t('progress.rewards.new')}
            </Button>
            {archived.length > 0 && (
              <Card>
                <Eyebrow dash mb="1">{t('progress.rewards.archived')}</Eyebrow>
                {archived.map(row)}
              </Card>
            )}
          </styled.div>
        }
        aside={
          <Card>
            <Eyebrow dash mb="2">{t('progress.rewards.history')}</Eyebrow>
            {data.history.length === 0 ? <Muted fontSize="13px">{t('progress.rewards.historyEmpty')}</Muted> : data.history.map((h, i) => (
              <styled.div key={h.id} display="flex" alignItems="center" gap="3" minH="48px" style={i ? { borderTop: '1px solid var(--colors-hairline)' } : undefined}>
                <styled.span flex="1" minW="0" fontSize="14px" truncate>{h.name}</styled.span>
                <Muted fontSize="13px">{date(h.redeemedOn)}</Muted>
                <styled.span fontSize="13px" fontVariantNumeric="tabular-nums" color="negative">−{h.price}</styled.span>
              </styled.div>
            ))}
          </Card>
        }
      />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('progress.rewards.new') : t('progress.rewards.edit')}>
        {editing !== null && <RewardForm reward={editing === 'new' ? null : editing} onDone={(s) => { if (s) set(s); setEditing(null) }} confirm={confirm} />}
      </Sheet>
    </>
  )
}

const REWARD_ICONS: Record<string, Icon> = {
  gift: Gift, pizza: Pizza, burger: Hamburger, 'ice-cream': IceCream, coffee: Coffee, film: FilmSlate,
  game: GameController, book: BookOpen, music: MusicNotes, travel: Airplane, clothes: TShirt, shopping: ShoppingBag, heart: Heart,
}
const rewardIcon = (k: string): Icon => REWARD_ICONS[k] ?? Gift

function RewardForm({ reward, onDone, confirm }: { reward: PersonalReward | null; onDone: (s?: RewardsState) => void; confirm: ReturnType<typeof useConfirm> }) {
  const { t } = useTranslation()
  const [name, setName] = useState(reward?.name ?? '')
  const [price, setPrice] = useState(String(reward?.price ?? 100))
  const [icon, setIcon] = useState(reward?.icon ?? 'gift')
  const [error, setError] = useState<string | null>(null)
  const body = (archived: boolean) => ({ name: name.trim(), icon, price: Number(price), archived })
  async function save(archived = reward?.archived ?? false) {
    const p = Number(price)
    if (!name.trim()) return setError(t('routine.nameRequired'))
    if (!Number.isInteger(p) || p < 1 || p > 100000) return setError(t('progress.rewards.price'))
    try { onDone(await api<RewardsState>(reward ? `/api/rewards/${reward.id}` : '/api/rewards', { method: reward ? 'PUT' : 'POST', json: body(archived) })) }
    catch (e) { setError(e instanceof ApiError ? e.message : t('auth.errors.network')) }
  }
  async function remove() {
    if (!reward || !(await confirm(t('progress.rewards.deleteConfirm')))) return
    try { onDone(await api<RewardsState>(`/api/rewards/${reward.id}`, { method: 'DELETE' })) } catch { setError(t('auth.errors.network')) }
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="4">
      <Field label={t('progress.rewards.name')}><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus /></Field>
      <Field label={t('progress.rewards.price')}><Input type="number" inputMode="numeric" min={1} max={100000} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      <Field label={t('finance.icon')} group>
        <styled.div role="radiogroup" aria-label={t('finance.icon')} display="grid" gap="2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(48px, 1fr))' }}>
          {Object.entries(REWARD_ICONS).map(([k, I]) => (
            <styled.button key={k} type="button" role="radio" aria-checked={icon === k} aria-label={t(`icons.${k}`, { defaultValue: k })} onClick={() => setIcon(k)} className="edge-chip"
              h="48px" display="flex" alignItems="center" justifyContent="center" borderRadius="control" borderWidth="0" cursor="pointer"
              style={{ background: icon === k ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'transparent', color: icon === k ? 'var(--accent)' : 'var(--colors-muted)', boxShadow: icon === k ? 'inset 0 0 0 1.5px var(--accent)' : undefined }}>
              <I size={24} weight="light" aria-hidden />
            </styled.button>
          ))}
        </styled.div>
      </Field>
      {error && <Muted role="alert" color="negative">{error}</Muted>}
      <ButtonRow>
        <Button variant="solid" onClick={() => void save()}>{t('finance.save')}</Button>
        {reward && <Button variant="outline" onClick={() => void save(!reward.archived)}>{reward.archived ? t('progress.rewards.unarchive') : t('progress.rewards.archive')}</Button>}
        {reward && <Button variant="outline" icon={<Trash size={20} weight="light" aria-hidden />} onClick={() => void remove()}>{t('finance.delete')}</Button>}
      </ButtonRow>
    </styled.div>
  )
}
