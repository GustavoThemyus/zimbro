import { useTranslation } from 'react-i18next'
import { styled } from 'styled-system/jsx'
import { BMI_BANDS, bmi, bmiBand, bmiPos, healthyRange } from './bmi'

const fmt1 = (v: number, lng: string) => new Intl.NumberFormat(lng, { maximumFractionDigits: 1 }).format(v)

/**
 * The BMI with its band and a scale from 15 to 40 split in the WHO bands, a marker where the person is, and the healthy
 * weight for their height. Under 18 the adult bands don't apply, so only the number shows, with a note.
 */
export function BmiBlock({ heightCm, kg, age }: { heightCm: number; kg: number; age?: number }) {
  const { t, i18n } = useTranslation()
  const v = bmi(heightCm, kg)
  if (v === null) return null
  const lng = i18n.language
  const adult = age === undefined || age >= 18
  const band = bmiBand(v)
  const color = BMI_BANDS.find((b) => b.band === band)!.color
  const [lo, hi] = healthyRange(heightCm)
  return (
    <styled.div display="flex" flexDirection="column" gap="2">
      <styled.div display="flex" alignItems="baseline" justifyContent="space-between" gap="3">
        <styled.span fontSize="13px" color="muted">{t('nutrition.bmi.title')}</styled.span>
        <styled.span fontSize="14px" fontVariantNumeric="tabular-nums">
          <strong>{fmt1(v, lng)}</strong>{adult && <styled.span ml="2" style={{ color }}>{t(`nutrition.bmi.band.${band}`)}</styled.span>}
        </styled.span>
      </styled.div>
      {adult ? (
        <>
          <div className="bmi-scale" role="img" aria-label={t('nutrition.bmi.aria', { value: fmt1(v, lng), band: t(`nutrition.bmi.band.${band}`) })}>
            {BMI_BANDS.map((b, i) => {
              const from = Math.max(15, b.from), to = BMI_BANDS[i + 1]?.from ?? 40
              return <span key={b.band} style={{ left: `${bmiPos(from)}%`, width: `${bmiPos(to) - bmiPos(from)}%`, background: b.color }} />
            })}
            <i style={{ left: `${bmiPos(v)}%` }} />
          </div>
          <styled.span fontSize="12px" color="muted">{t('nutrition.bmi.healthy', { lo: fmt1(lo, lng), hi: fmt1(hi, lng) })}</styled.span>
        </>
      ) : <styled.span fontSize="12px" color="muted">{t('nutrition.bmi.minor')}</styled.span>}
    </styled.div>
  )
}
