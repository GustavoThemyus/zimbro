import { Coins } from '@phosphor-icons/react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Display, Muted, Segmented } from '../../components/ui'
import { useShop } from '../../lib/progress'
import { useCountUp } from '../../lib/useCountUp'
import { AchievementsTab } from './AchievementsTab'
import { RewardsTab } from './RewardsTab'
import { ShopTab } from './ShopTab'
import { InventoryTab } from './InventoryTab'
import { MODULES } from '../../lib/modules'

type Tab = 'conquistas' | 'loja' | 'inventario' | 'recompensas'

export function ProgressPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const tab = (['conquistas', 'loja', 'inventario', 'recompensas'].includes(params.get('aba') ?? '') ? params.get('aba') : 'conquistas') as Tab
  const shop = useShop()
  const tokens = useCountUp(shop.data?.tokens ?? 0)
  return (
    <styled.div display="flex" flexDirection="column" gap="4" w="full">
      <styled.div display="flex" alignItems={{ base: 'flex-start', md: 'flex-end' }} justifyContent="space-between" gap="4" flexWrap="wrap">
        <div>
          <Display>{MODULES.vault.brand}</Display>
          <Muted fontSize="13px" mt="1"><styled.span color="gray.12">{t('progress.title')}</styled.span> · {t('progress.tagline')}</Muted>
        </div>
        <styled.div display="flex" alignItems="center" gap="2" aria-label={`${t('progress.balance')}: ${tokens} ${t('progress.tokens')}`}>
          <Coins size={24} weight="light" aria-hidden style={{ color: 'var(--accent)' }} />
          <styled.span fontSize="22px" fontWeight="600" fontVariantNumeric="tabular-nums">{shop.data ? tokens : '–'}</styled.span>
          <Muted fontSize="13px">{t('progress.tokens')}</Muted>
        </styled.div>
      </styled.div>
      <Segmented<Tab> label={t('progress.title')} value={tab} onChange={(v) => setParams({ aba: v }, { replace: true })}
        options={[{ value: 'conquistas', label: t('progress.tabs.achievements') }, { value: 'loja', label: t('progress.tabs.shop') }, { value: 'inventario', label: t('progress.tabs.inventory') }, { value: 'recompensas', label: t('progress.tabs.rewards') }]} />
      <div key={tab} className="tab-in">
        {tab === 'conquistas' && <AchievementsTab />}
        {tab === 'loja' && <ShopTab />}
        {tab === 'inventario' && <InventoryTab />}
        {tab === 'recompensas' && <RewardsTab />}
      </div>
    </styled.div>
  )
}
