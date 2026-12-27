import { Baby, Barbell, BookOpen, Brain, Check, Code, Cross, Disc, Globe, Hammer, Heart, House, Infinity as InfinityIcon, Lightning, Lock, Medal, Shield, Sun, SunHorizon, Translate, TreeStructure, type Icon } from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { useAuth } from '../../app/AuthContext'
import { Badge, Button, Eyebrow, Loading, Muted, NativeSelect, Skeleton, Toggle } from '../../components/ui'
import { useConfirm } from '../../components/ui/Confirm'
import { api } from '../../lib/api'
import { useShop } from '../../lib/progress'
import { EXTRA_ACCENTS, WORK_AREAS, type ShopItem, type ShopKind, type ShopState, type WorkArea } from '../../lib/types'
import { ItemPreview } from '../look/ItemPreview'
import { KINDS, useKindFilter, useWear, type Wear } from './shopShared'
import { KindFilter } from './KindFilter'
import { useLook } from '../look/useLook'
import { PurchaseSpotlight } from './PurchaseSpotlight'
import { burst } from '../progression/effects'
import { feedback } from '../progression/feedback'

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
  const { set, wear } = useWear()
  const { cat, setCat, kinds } = useKindFilter()
  if (!data) return <Loading label={t('common.loading')}><div className="shop-grid">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} h="236px" radius="16px" />)}</div></Loading>
  return (
    <styled.div display="flex" flexDirection="column" gap="8">
      <KindFilter cat={cat} onChange={setCat} available={KINDS.filter((k) => data.items.some((i) => i.kind === k))} />
      {kinds.map((k) => <ShopSection key={k} kind={k} items={data.items.filter((i) => i.kind === k)} state={data} onBought={set} wear={wear} idPrefix="shop" />)}
    </styled.div>
  )
}

/** One kind of item: heading, help, the controls that kind needs (area and on/off for backgrounds, effects on/off), and the cards. */
export function ShopSection({ kind, items, state, onBought, wear, idPrefix }: {
  kind: ShopKind; items: ShopItem[]; state: ShopState; onBought: (s: ShopState) => void; wear: Wear; idPrefix: string
}) {
  const { t } = useTranslation()
  const { look, save } = useLook()
  if (items.length === 0) return null
  return (
    <section aria-labelledby={`${idPrefix}-${kind}`}>
      <styled.div display="flex" alignItems="flex-end" justifyContent="space-between" gap="3" mb="3" flexWrap="wrap">
        <div>
          <Eyebrow id={`${idPrefix}-${kind}`} dash>{t(`progress.sections.${kind}`)}</Eyebrow>
          <Muted fontSize="13px" mt="1">{t(`progress.sectionHelp.${kind}`)}</Muted>
        </div>
        {kind === 'EFFECT' && state.items.some((i) => i.kind === 'EFFECT' && i.owned) && (
          <styled.div minW="200px"><Toggle label={t('progress.effectsOn')} checked={state.effects} onChange={(v) => wear({ effects: v })} /></styled.div>
        )}
        {kind === 'BACKGROUND' && (
          <styled.div display="flex" gap="3" alignItems="flex-end" flexWrap="wrap">
            <styled.label display="flex" flexDirection="column" gap="1" fontSize="12px" color="muted" minW="200px">
              {t('look.area')}
              <NativeSelect value={look.area ?? ''} aria-label={t('look.area')} onChange={(e) => void save({ area: (e.target.value || null) as WorkArea | null })}>
                <option value="">{t('look.areaNone')}</option>
                {WORK_AREAS.map((a) => <option key={a} value={a}>{t(`look.areas.${a}`)}</option>)}
              </NativeSelect>
            </styled.label>
            {look.background && <styled.div minW="200px" className="look-toggle"><Toggle label={t('look.showBackground')} checked={look.backgroundOn} onChange={(v) => void save({ backgroundOn: v })} /></styled.div>}
          </styled.div>
        )}
      </styled.div>
      <div className="shop-grid">
        {items.map((i) => <ItemCard key={i.code} item={i} state={state} onBought={onBought} wear={wear} />)}
      </div>
    </section>
  )
}

export function ItemCard({ item, state, onBought, wear }: { item: ShopItem; state: ShopState; onBought: (s: ShopState) => void; wear: Wear }) {
  const { t } = useTranslation()
  const confirm = useConfirm()
  const { me, saveSettings } = useAuth()
  const { look, save } = useLook()
  const name = t(`progress.items.${item.code}`)
  const [celebrate, setCelebrate] = useState(false)
  const buy = useMutation({
    mutationFn: () => api<ShopState>(`/api/shop/buy/${item.code}`, { method: 'POST' }),
    onSuccess: (s) => {
      onBought(s)
      setCelebrate(true)
      feedback('purchase')
      if (s.effects && s.items.some((i) => i.code === 'EFFECT_CONFETTI' && i.owned)) burst('confetti')
    },
  })
  const accent = item.kind === 'ACCENT' ? EXTRA_ACCENTS.find((a) => `ACCENT_${a.value.toUpperCase()}` === item.code) : undefined
  const inUse = item.kind === 'TITLE' ? state.title === item.code
    : item.kind === 'FRAME' ? state.frame === item.code
    : item.kind === 'ACCENT' ? me?.settings.accent === accent?.value
    : item.kind === 'EFFECT' ? item.owned && state.effects
    : item.kind === 'BACKGROUND' ? look.background === item.code && look.backgroundOn
    : item.kind === 'PALETTE' ? look.palette === item.code : false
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
    if (item.kind === 'BACKGROUND') void save(inUse ? { backgroundOn: false } : { background: item.code, backgroundOn: true })
    if (item.kind === 'PALETTE') void save({ palette: inUse ? null : item.code })
  }

  const action = item.owned ? (
    item.kind === 'EFFECT' ? <Muted fontSize="13px" display="flex" alignItems="center" gap="1"><Check size={14} aria-hidden />{t('progress.bought')}</Muted>
      : inUse && item.kind === 'ACCENT' ? null
      : <Button variant="outline" size="sm" w="full" onClick={onUse}>{inUse ? t('progress.remove') : t('progress.use')}</Button>
  ) : item.unlocked ? (
    <Button variant="solid" size="sm" w="full" onClick={() => void onBuy()} disabled={short > 0 || buy.isPending} aria-label={`${name}: ${t('progress.buy', { price: item.price })}`}>
      {short > 0 ? t('progress.notEnough', { n: short }) : t('progress.buy', { price: item.price })}
    </Button>
  ) : null

  return (
    <article className="shop-card" data-rarity={item.rarity} data-locked={!item.unlocked && !item.owned ? true : undefined} aria-label={name}>
      <ItemPreview item={item} name={name} titleIcon={TITLE_ICONS[item.code]} />
      <styled.div display="flex" flexDirection="column" gap="1" flex="1">
        <styled.p fontSize="15px" fontWeight="600" lineHeight="1.3">{name}</styled.p>
        <styled.span display="flex" alignItems="center" gap="2" flexWrap="wrap">
          <span className="rarity-tag" data-rarity={item.rarity}>{t(`progress.rarity.${item.rarity}`)}</span>
          {inUse && <Badge tone="positive">{t('progress.inUse')}</Badge>}
          {item.free && <Badge tone="positive">{t('look.yourArea')}</Badge>}
        </styled.span>
        {reason && !item.owned
          ? <Muted fontSize="12px" mt="1" display="flex" alignItems="center" gap="1"><Lock size={13} weight="light" aria-hidden />{reason}, {item.price}</Muted>
          : !item.owned && <Muted fontSize="12px" mt="1" fontVariantNumeric="tabular-nums">{item.price} {t('progress.tokens')}</Muted>}
      </styled.div>
      {action && <div>{action}</div>}
      {celebrate && <PurchaseSpotlight item={item} name={name} titleIcon={TITLE_ICONS[item.code]}
        onUse={item.kind === 'EFFECT' ? undefined : onUse} onClose={() => setCelebrate(false)} />}
    </article>
  )
}
