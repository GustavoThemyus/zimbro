/** Body mass index: weight over height squared, one decimal. Null when either is missing or out of range. */
export function bmi(heightCm: number, kg: number): number | null {
  if (!(heightCm >= 100 && heightCm <= 250) || !(kg >= 30 && kg <= 300)) return null
  const m = heightCm / 100
  return Math.round((kg / (m * m)) * 10) / 10
}

/** WHO bands for adults. */
export type BmiBand = 'UNDER' | 'NORMAL' | 'OVER' | 'OBESE1' | 'OBESE2' | 'OBESE3'
export const BMI_BANDS: { band: BmiBand; from: number; color: string }[] = [
  { band: 'UNDER', from: 0, color: '#6cb4ff' },
  { band: 'NORMAL', from: 18.5, color: 'var(--check, #7cc47f)' },
  { band: 'OVER', from: 25, color: '#d4a24c' },
  { band: 'OBESE1', from: 30, color: '#e0915c' },
  { band: 'OBESE2', from: 35, color: '#d9694f' },
  { band: 'OBESE3', from: 40, color: '#c4453c' },
]
export function bmiBand(v: number): BmiBand {
  let b: BmiBand = 'UNDER'
  for (const x of BMI_BANDS) if (v >= x.from) b = x.band
  return b
}

/** The weight range that falls in the normal band for this height (18.5 to 24.9), in kg with one decimal. */
export function healthyRange(heightCm: number): [number, number] {
  const m2 = (heightCm / 100) ** 2
  return [Math.round(18.5 * m2 * 10) / 10, Math.round(24.9 * m2 * 10) / 10]
}

/** Where a value sits on the drawn scale (15 to 40), 0 to 100. */
export const bmiPos = (v: number) => Math.min(100, Math.max(0, ((v - 15) / 25) * 100))
