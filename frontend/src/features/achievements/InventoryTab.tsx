import { useTranslation } from 'react-i18next'
import { Backpack } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { NavHint } from '../../components/NavHint'
import { ListSkeleton } from '../../components/skeletons'
import { EmptyState, Muted } from '../../components/ui'
import { useShop } from '../../lib/progress'
import { ShopSection } from './ShopTab'
import { KINDS, sortItems, useKindFilter, useShopSort, useWear } from './shopShared'
import { KindFilter } from './KindFilter'

/** What the user already owns, grouped like the shop, ready to put on or take off. */
export function InventoryTab() {
  const { t, i18n } = useTranslation()
  const { data } = useShop()
  const { set, wear } = useWear()
  const { cat, setCat, kinds } = useKindFilter()
  const { sort, setSort } = useShopSort()
  if (!data) return <ListSkeleton rows={4} end="value" />
  const owned = data.items.filter((i) => i.owned)
  if (owned.length === 0) {
    return (
      <EmptyState icon={Backpack} action={<NavHint to="/conquistas?aba=loja">{t('hints.shop')}</NavHint>}>
        {t('progress.inventory.empty')}
      </EmptyState>
    )
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="6">
      <Muted fontSize="13px">{t('progress.inventory.count', { count: owned.length })}</Muted>
      <KindFilter cat={cat} onChange={setCat} available={KINDS.filter((k) => owned.some((i) => i.kind === k))} sort={sort} onSort={setSort} />
      {kinds.map((k) => <ShopSection key={k} kind={k} items={sortItems(owned.filter((i) => i.kind === k), sort, (i) => t(`progress.items.${i.code}`), i18n.language)} state={data} onBought={set} wear={wear} idPrefix="inv" />)}
    </styled.div>
  )
}
