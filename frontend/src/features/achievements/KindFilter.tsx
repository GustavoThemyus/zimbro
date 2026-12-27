import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { ChoiceGroup, NativeSelect } from '../../components/ui'
import type { ShopKind } from '../../lib/types'
import { KINDS, SORTS, type ShopSort } from './shopShared'

type Cat = ShopKind | 'ALL'

/** Chips: all, then each kind that has something to show. */
export function KindFilter({ cat, onChange, available, sort, onSort }: { cat: Cat; onChange: (c: Cat) => void; available: ShopKind[]; sort?: ShopSort; onSort?: (s: ShopSort) => void }) {
  const { t } = useTranslation()
  const opts: Cat[] = ['ALL', ...KINDS.filter((k) => available.includes(k))]
  return (
    <styled.div display="flex" flexWrap="wrap" alignItems="center" gap="3" justifyContent="space-between">
      <ChoiceGroup<Cat> label={t('progress.filterKinds')} value={cat} onChange={onChange} mark={false}
        options={opts.map((c) => ({ value: c, label: c === 'ALL' ? t('progress.filterAll') : t(`progress.sections.${c}`) }))} />
      {sort && onSort && (
        <styled.div display="flex" alignItems="center" gap="2" fontSize="13px" color="muted" minW="220px">
          <span aria-hidden>{t('progress.sort')}</span>
          <styled.div flex="1">
            <NativeSelect value={sort} aria-label={t('progress.sort')} onChange={(e) => onSort(e.target.value as ShopSort)}>
              {SORTS.map((s) => <option key={s} value={s}>{t(`progress.sorts.${s}`)}</option>)}
            </NativeSelect>
          </styled.div>
        </styled.div>
      )}
    </styled.div>
  )
}
