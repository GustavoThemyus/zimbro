import { useTranslation } from 'react-i18next'
import { ChoiceGroup } from '../../components/ui'
import type { ShopKind } from '../../lib/types'
import { KINDS } from './shopShared'

type Cat = ShopKind | 'ALL'

/** Chips: all, then each kind that has something to show. */
export function KindFilter({ cat, onChange, available }: { cat: Cat; onChange: (c: Cat) => void; available: ShopKind[] }) {
  const { t } = useTranslation()
  const opts: Cat[] = ['ALL', ...KINDS.filter((k) => available.includes(k))]
  return (
    <ChoiceGroup<Cat> label={t('progress.filterKinds')} value={cat} onChange={onChange} mark={false}
      options={opts.map((c) => ({ value: c, label: c === 'ALL' ? t('progress.filterAll') : t(`progress.sections.${c}`) }))} />
  )
}
