import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Backpack } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { CardGrid } from '../../components/layout/TwoCol'
import { ListSkeleton } from '../../components/skeletons'
import { Button, EmptyState, Eyebrow, Muted, Toggle } from '../../components/ui'
import { api } from '../../lib/api'
import { useShop } from '../../lib/progress'
import type { ShopKind, ShopState } from '../../lib/types'
import { ItemCard } from './ShopTab'

const KINDS: ShopKind[] = ['TITLE', 'FRAME', 'ACCENT', 'EFFECT']

/** What the user already owns, grouped like the shop, ready to put on or take off. */
export function InventoryTab() {
  const { t } = useTranslation()
  const { data } = useShop()
  const qc = useQueryClient()
  const set = (s: ShopState) => { qc.setQueryData(['shop'], s); void qc.invalidateQueries({ queryKey: ['gamification'] }) }
  const equip = useMutation({
    mutationFn: (p: { title: string | null; frame: string | null; effects: boolean }) => api<ShopState>('/api/shop/equip', { method: 'PUT', json: p }),
    onSuccess: set,
  })
  if (!data) return <ListSkeleton rows={4} end="value" />
  const wear = (patch: Partial<{ title: string | null; frame: string | null; effects: boolean }>) =>
    equip.mutate({ title: data.title, frame: data.frame, effects: data.effects, ...patch })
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
      {KINDS.filter((k) => owned.some((i) => i.kind === k)).map((k) => (
        <section key={k} aria-labelledby={`inv-${k}`}>
          <styled.div display="flex" alignItems="flex-end" justifyContent="space-between" gap="3" mb="3">
            <Eyebrow id={`inv-${k}`} dash>{t(`progress.sections.${k}`)}</Eyebrow>
            {k === 'EFFECT' && <styled.div minW="200px"><Toggle label={t('progress.effectsOn')} checked={data.effects} onChange={(v) => wear({ effects: v })} /></styled.div>}
          </styled.div>
          <CardGrid>
            {owned.filter((i) => i.kind === k).map((i) => <ItemCard key={i.code} item={i} state={data} onBought={set} wear={wear} />)}
          </CardGrid>
        </section>
      ))}
    </styled.div>
  )
}
