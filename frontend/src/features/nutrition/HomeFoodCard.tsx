import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ForkKnife, Plus } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Button, Card, Eyebrow, IconRing, ProgressBar } from '../../components/ui'
import { NavHint } from '../../components/NavHint'
import { useNutritionDay } from './common'

/** Home: calories today against the target, and a shortcut that opens the log with the field focused. */
export function HomeFoodCard() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { data } = useNutritionDay()
  if (!data) return null
  const eaten = data.totals.kcal
  const target = data.target?.kcal
  const n = (v: number) => new Intl.NumberFormat(i18n.language).format(v)
  return (
    <Card data-zone="2" className="food-card">
      <styled.div display="flex" alignItems="center" gap="4" flexWrap={{ base: 'wrap', sm: 'nowrap' }}>
        <IconRing icon={ForkKnife} size={44} color="var(--mod-food)" />
        <styled.div flex="1" minW="200px">
          <styled.div display="flex" justifyContent="space-between" alignItems="baseline" gap="3">
            <Eyebrow>{t('nutrition.title')}</Eyebrow>
            <styled.p fontSize="14px" fontVariantNumeric="tabular-nums">
              <strong>{n(eaten)}</strong> <styled.span color="muted">{target ? t('nutrition.ofTarget', { kcal: n(target) }) : t('nutrition.kcal')}</styled.span>
            </styled.p>
          </styled.div>
          {target
            ? <styled.div mt="2"><ProgressBar label={t('nutrition.kcal')} value={(eaten / target) * 100} color="var(--mod-food)" tone={eaten > target ? 'negative' : 'positive'} /></styled.div>
            : <NavHint to="/alimentacao">{t('nutrition.profile.fillShort')}</NavHint>}
        </styled.div>
        <Button variant="outline" icon={<Plus size={18} aria-hidden />} onClick={() => navigate('/alimentacao?registrar=1')}>{t('nutrition.log.short')}</Button>
      </styled.div>
    </Card>
  )
}
