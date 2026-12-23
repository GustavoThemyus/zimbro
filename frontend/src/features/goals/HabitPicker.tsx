import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { Chip, Field, IconRing, Muted } from '../../components/ui'
import { habitIcon } from '../routine/common'
import { useHabitList } from './common'

export const HABITS_MAX = 5

/** Rotina habits a goal leans on (up to 5), as check chips. Used by life and financial goals alike. */
export function HabitPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useTranslation()
  const habits = useHabitList()
  const active = (habits.data ?? []).filter((h) => !h.archived)
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : value.length >= HABITS_MAX ? value : [...value, id])
  return (
    <Field group label={t('goals.habits')} hint={active.length ? t('goals.habitsHint') : undefined}>
      {active.length === 0 ? <Muted fontSize="13px">{t('goals.noHabits')}</Muted> : (
        <styled.div display="flex" flexWrap="wrap" gap="2">
          {active.map((h) => (
            <Chip key={h.id} mark="check" active={value.includes(h.id)} onClick={() => toggle(h.id)}>
              <IconRing icon={habitIcon(h.icon)} size={24} color={h.color} />{h.name}
            </Chip>
          ))}
        </styled.div>
      )}
    </Field>
  )
}
