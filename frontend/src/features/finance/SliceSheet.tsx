import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CaretLeft, Receipt } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { api } from '../../lib/api'
import { formatMoney } from '../../lib/money'
import { mask, useHideValues } from '../../lib/hideValues'
import type { EntryKind, FinTx } from '../../lib/types'
import { EmptyState, Muted, Sheet } from '../../components/ui'
import { useCards, useCategories } from './common'
import { TxRow } from './TxBits'
import { TxPanel } from './EntriesTab'

export interface SliceRef { categoryId: string | null; label: string; color: string; value: number }

/** A donut slice opened: that category's entries in the month (newest first); one of them opens in full. */
export function SliceSheet({ slice, kind, month, currency, onClose }: { slice: SliceRef | null; kind: EntryKind; month: string; currency: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const [hidden] = useHideValues()
  const [open, setOpen] = useState<FinTx | null>(null)
  const cats = useCategories().data ?? []
  const cards = useCards().data ?? []
  const cat = slice ? (slice.categoryId ?? 'none') : ''
  const q = useQuery({
    queryKey: ['fin', 'tx', month, 'slice', kind, cat],
    queryFn: () => api<FinTx[]>(`/api/finance/transactions?month=${month}&kind=${kind}&category=${cat}`),
    enabled: slice !== null,
  })
  const list = q.data ?? []
  const close = () => { setOpen(null); onClose() }
  return (
    <Sheet open={slice !== null} onClose={close} title={open ? t('finance.detail.title') : slice?.label ?? ''}>
      {slice && (open ? (
        <styled.div display="flex" flexDirection="column" gap="3">
          <styled.button type="button" onClick={() => setOpen(null)} alignSelf="flex-start" display="inline-flex" alignItems="center" gap="1" bg="transparent" borderWidth="0" cursor="pointer" color="muted" fontSize="13px" p="0" minH="36px">
            <CaretLeft size={16} weight="light" aria-hidden />{slice.label}
          </styled.button>
          <TxPanel key={open.id} tx={open} onDone={() => setOpen(null)} onReward={() => {}} />
        </styled.div>
      ) : (
        <styled.div display="flex" flexDirection="column" gap="4">
          <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3">
            <styled.span display="inline-flex" alignItems="center" gap="2" fontSize="13px" color="muted">
              <span aria-hidden className="dot" style={{ background: slice.color }} />{t(kind === 'EXPENSE' ? 'finance.slice.spent' : 'finance.slice.received')}
            </styled.span>
            <styled.span fontFamily="money" fontSize="22px" fontWeight="600" fontVariantNumeric="tabular-nums">{mask(hidden, formatMoney(slice.value, currency, i18n.language))}</styled.span>
          </styled.div>
          {q.data && <Muted fontSize="12px" mt="-3">{t('finance.slice.count', { count: list.length })}</Muted>}
          <styled.div display="flex" flexDirection="column">
            {q.data && list.length === 0 && <EmptyState icon={Receipt}>{t('finance.entriesEmpty')}</EmptyState>}
            {list.map((x) => <TxRow key={x.id} tx={x} categories={cats} cards={cards} onOpen={() => setOpen(x)} />)}
          </styled.div>
        </styled.div>
      ))}
    </Sheet>
  )
}
