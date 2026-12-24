import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Backpack } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { ListSkeleton } from '../../components/skeletons'
import { Button, EmptyState, Muted } from '../../components/ui'
import { useShop } from '../../lib/progress'
import { ShopSection } from './ShopTab'
import { KINDS, useWear } from './shopShared'

/** What the user already owns, grouped like the shop, ready to put on or take off. */
export function InventoryTab() {
  const { t } = useTranslation()
  const { data } = useShop()
  const { set, wear } = useWear()
  if (!data) return <ListSkeleton rows={4} end="value" />
  const owned = data.items.filter((i) => i.owned)
  if (owned.length === 0) {
    return (
      <EmptyState icon={Backpack} action={<Link to="/conquistas?aba=loja"><Button variant="outline">{t('progress.inventory.toShop')}</Button></Link>}>
        {t('progress.inventory.empty')}
      </EmptyState>
    )
  }
  return (
    <styled.div display="flex" flexDirection="column" gap="6">
      <Muted fontSize="13px">{t('progress.inventory.count', { count: owned.length })}</Muted>
      {KINDS.map((k) => <ShopSection key={k} kind={k} items={owned.filter((i) => i.kind === k)} state={data} onBought={set} wear={wear} idPrefix="inv" />)}
    </styled.div>
  )
}
