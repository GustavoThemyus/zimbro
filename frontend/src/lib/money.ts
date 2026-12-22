import type { FxRate } from './types'

/** Converts via a USD pivot. Mirrors backend FxMath. Returns null when a rate is missing. */
export function convert(amount: number, from: string, to: string, rates: FxRate[]): number | null {
  if (from === to) return amount
  const f = rates.find((r) => r.code === from)?.usdPerUnit
  const t = rates.find((r) => r.code === to)?.usdPerUnit
  if (!f || !t) return null
  return (amount * f) / t
}

const CRYPTO = new Set(['BTC', 'ETH', 'USDT', 'SOL', 'LTC'])

export function formatMoney(value: number, currency: string, locale: string): string {
  if (CRYPTO.has(currency)) {
    const digits = currency === 'USDT' ? 2 : Math.abs(value) < 1 ? 6 : 4
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 2 }).format(value)} ${currency}`
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value)
}
