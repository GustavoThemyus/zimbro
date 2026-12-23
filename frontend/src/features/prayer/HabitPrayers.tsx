import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Chip, ChoiceGroup, Field, Muted } from '../../components/ui'
import { usePrayers } from './usePrayers'

/** In the habit form: prayers that complete this habit when prayed, and whether one or all of them are needed. Hidden while there are none. */
export function HabitPrayers({ ids, onIds, rule, onRule }: { ids: string[]; onIds: (v: string[]) => void; rule: 'ANY' | 'ALL'; onRule: (v: 'ANY' | 'ALL') => void }) {
  const { t } = useTranslation()
  const { data } = usePrayers()
  const prayers = data?.prayers ?? []
  if (prayers.length === 0) return null
  const toggle = (id: string) => onIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, 10))
  return (
    <Field group label={t('prayer.habit.label')} hint={t('prayer.habit.hint')}>
      <styled.div display="flex" flexWrap="wrap" gap="2">
        {prayers.map((p) => <Chip key={p.id} mark="check" active={ids.includes(p.id)} aria-pressed={ids.includes(p.id)} onClick={() => toggle(p.id)}>{p.name}</Chip>)}
      </styled.div>
      {ids.length > 1 && (
        <styled.div mt="2">
          <ChoiceGroup<'ANY' | 'ALL'> label={t('prayer.habit.rule')} value={rule} onChange={onRule}
            options={[{ value: 'ANY', label: t('prayer.habit.any') }, { value: 'ALL', label: t('prayer.habit.all') }]} />
        </styled.div>
      )}
      {ids.length > 0 && <Muted fontSize="12px">{ids.length === 1 || rule === 'ANY' ? t('prayer.habit.anyHint') : t('prayer.habit.allHint')}</Muted>}
    </Field>
  )
}
