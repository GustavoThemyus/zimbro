import { Baby, Barbell, BookOpen, Brain, Check, Code, Cross, Disc, Globe, Hammer, Heart, House, Infinity as InfinityIcon, Lightning, Lock, Medal, Shield, Sparkle, Sun, SunHorizon, Translate, TreeStructure, type Icon } from '@phosphor-icons/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { UserAvatar } from '../../components/UserAvatar'
import { CardGrid } from '../../components/layout/TwoCol'
import { ListSkeleton } from '../../components/skeletons'
import { Badge, Button, Card, Eyebrow, Muted, Toggle } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { api } from '../../lib/api'
import { useShop } from '../../lib/progress'
import { EXTRA_ACCENTS, type ShopItem, type ShopKind, type ShopState } from '../../lib/types'

const KINDS: ShopKind[] = ['TITLE', 'FRAME', 'ACCENT', 'EFFECT']

/** Each title gets a symbol of what it stands for (not a letter): the early riser a sunrise, the learner a book, the Atlas a globe. */
const TITLE_ICONS: Record<string, Icon> = {
  TITLE_FIRST_UP: SunHorizon, TITLE_DAWN_SENTINEL: Sun, TITLE_CONSTANT: InfinityIcon, TITLE_TIRELESS_LEARNER: BookOpen, TITLE_BILINGUAL: Translate,
  TITLE_SHARP_MIND: Brain, TITLE_CLOSED_GUARD: Shield, TITLE_IRON_DISCIPLINE: Barbell, TITLE_BLACK_BELT_IN_PROGRESS: Medal, TITLE_BUILDER: Hammer,
  TITLE_SYSTEMS_ARCHITECT: TreeStructure, TITLE_CODE_FORGER: Code, TITLE_FUTURE_HUSBAND: Heart, TITLE_FUTURE_FATHER: Baby, TITLE_PILLAR_OF_HOME: House,
  TITLE_STRONG_IN_EVERY_WAY: Lightning, TITLE_TOWARD_SAINTHOOD: Cross, TITLE_DISCOBOLUS: Disc, TITLE_EVERYDAY_ATLAS: Globe,
}

export function ShopTab() {
  const { t } = useTranslation()
  const { data } = useShop()
  const qc = useQueryClient()
  const set = (s: ShopState) => { qc.setQueryData(['shop'], s); void qc.invalidateQueries({ queryKey: ['gamification'] }) }
  const equip = useMutation({
    mutationFn: (p: { title: string | null; frame: string | null; effects: boolean }) => api<ShopState>('/api/shop/equip', { method: 'PUT', json: p }),
    onSuccess: set,
  })
  if (!data) return <ListSkeleton rows={6} end="value" />
  const wear = (patch: Partial<{ title: string | null; frame: string | null; effects: boolean }>) =>
    equip.mutate({ title: data.title, frame: data.frame, effects: data.effects, ...patch })
  return (
    <styled.div display="flex" flexDirection="column" gap="6">
      {KINDS.map((k) => (
        <section key={k} aria-labelledby={`shop-${k}`}>
          <styled.div display="flex" alignItems="flex-end" justifyContent="space-between" gap="3" mb="3">
            <div>
              <Eyebrow id={`shop-${k}`} dash>{t(`progress.sections.${k}`)}</Eyebrow>
              <Muted fontSize="13px" mt="1">{t(`progress.sectionHelp.${k}`)}</Muted>
            </div>
            {k === 'EFFECT' && data.items.some((i) => i.kind === 'EFFECT' && i.owned) && (
              <styled.div minW="200px"><Toggle label={t('progress.effectsOn')} checked={data.effects} onChange={(v) => wear({ effects: v })} /></styled.div>
            )}
          </styled.div>
          <CardGrid>
            {data.items.filter((i) => i.kind === k).map((i) => <ItemCard key={i.code} item={i} state={data} onBought={set} wear={wear} />)}
          </CardGrid>
        </section>
      ))}
    </styled.div>
  )
}

export function ItemCard({ item, state, onBought, wear }: {
  item: ShopItem; state: ShopState; onBought: (s: ShopState) => void
  wear: (p: Partial<{ title: string | null; frame: string | null }>) => void
}) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const { me, saveSettings } = useAuth()
  const name = t(`progress.items.${item.code}`)
  const buy = useMutation({ mutationFn: () => api<ShopState>(`/api/shop/buy/${item.code}`, { method: 'POST' }), onSuccess: onBought })
  const accent = item.kind === 'ACCENT' ? EXTRA_ACCENTS.find((a) => `ACCENT_${a.value.toUpperCase()}` === item.code) : undefined
  const inUse = item.kind === 'TITLE' ? state.title === item.code
    : item.kind === 'FRAME' ? state.frame === item.code
    : item.kind === 'ACCENT' ? me?.settings.accent === accent?.value
    : item.kind === 'EFFECT' ? item.owned && state.effects : false
  const short = item.price - state.tokens
  const reason = !item.unlocked
    ? item.minRank !== null && state.rankIndex < item.minRank
      ? t('progress.needRank', { rank: t(`ranks.r${item.minRank}`) })
      : t('progress.needAchievement', { name: (t(`progress.ach.${item.achievement}`, { returnObjects: true }) as unknown as string[])[0], tier: t(`progress.tiers.${item.achievementTier}`) })
    : null

  async function onBuy() {
    if (!(await confirm({ message: t('progress.buyConfirm', { name, price: item.price }), confirmLabel: t('progress.buyLabel'), danger: false }))) return
    buy.mutate()
  }
  function onUse() {
    if (item.kind === 'TITLE') wear({ title: inUse ? null : item.code })
    if (item.kind === 'FRAME') wear({ frame: inUse ? null : item.code })
    if (item.kind === 'ACCENT' && accent && !inUse) void saveSettings({ accent: accent.value })
  }

  const action = item.owned ? (
    item.kind === 'EFFECT' ? <Muted fontSize="13px" display="flex" alignItems="center" gap="1"><Check size={14} aria-hidden />{t('progress.bought')}</Muted>
      : inUse && item.kind === 'ACCENT' ? null
      : <Button variant="outline" onClick={onUse}>{inUse ? t('progress.remove') : t('progress.use')}</Button>
  ) : item.unlocked ? (
    <Button variant="solid" onClick={() => void onBuy()} disabled={short > 0 || buy.isPending} aria-label={`${name}: ${t('progress.buy', { price: item.price })}`}>
      {short > 0 ? t('progress.notEnough', { n: short }) : t('progress.buy', { price: item.price })}
    </Button>
  ) : null

  return (
    <Card density="compact" display="flex" alignItems="center" gap="3" flexWrap="wrap" style={!item.unlocked && !item.owned ? { opacity: 0.72 } : undefined}>
      <Preview item={item} name={name} accent={accent?.dark} />
      <styled.div flex="1" minW="140px">
        <styled.p fontSize="15px" fontWeight="600" display="flex" alignItems="center" gap="2">{name}{inUse && <Badge tone="positive">{t('progress.inUse')}</Badge>}</styled.p>
        {reason && !item.owned
          ? <Muted fontSize="13px" mt="0.5" display="flex" alignItems="center" gap="1"><Lock size={13} weight="light" aria-hidden />{reason} · {item.price}</Muted>
          : !item.owned && <Muted fontSize="13px" mt="0.5" fontVariantNumeric="tabular-nums">{item.price} {t('progress.tokens')}</Muted>}
      </styled.div>
      {action && <styled.div flexShrink="0">{action}</styled.div>}
    </Card>
  )
}

function Preview({ item, name, accent }: { item: ShopItem; name: string; accent?: string }) {
  const { me, photoUrl } = useAuth()
  if (item.kind === 'FRAME') return <UserAvatar name={me?.displayName ?? ''} src={photoUrl} size={44} frame={item.code} />
  if (item.kind === 'ACCENT') return <styled.span w="44px" h="44px" borderRadius="pill" flexShrink="0" style={{ background: accent, boxShadow: '0 0 0 1px var(--colors-hairline-strong)' }} aria-hidden />
  if (item.kind === 'EFFECT') return <styled.span w="44px" h="44px" display="flex" alignItems="center" justifyContent="center" flexShrink="0" aria-hidden><Sparkle size={32} weight="light" style={{ color: 'var(--accent)' }} /></styled.span>
  const TitleIcon = TITLE_ICONS[item.code] ?? Medal
  return (
    <styled.span w="44px" h="44px" display="flex" alignItems="center" justifyContent="center" flexShrink="0" borderRadius="pill" aria-hidden title={name}
      style={{ boxShadow: 'inset 0 0 0 1px var(--colors-hairline-strong)', color: 'var(--accent)' }}>
      <TitleIcon size={22} weight="light" />
    </styled.span>
  )
}
