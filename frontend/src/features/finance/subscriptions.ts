import type { FinRecurrence } from '../../lib/types'

/** What a recurring charge costs in an average month: weekly ×52/12, yearly ÷12. */
export const monthlyCost = (r: Pick<FinRecurrence, 'amount' | 'frequency'>) =>
  r.frequency === 'WEEKLY' ? (r.amount * 52) / 12 : r.frequency === 'YEARLY' ? r.amount / 12 : r.amount

/** Ride apps a transport expense can name; their marks live in /brands. */
export const RIDES = [{ code: 'UBER', file: 'uber', name: 'Uber' }, { code: 'NINETY9', file: '99', name: '99' }] as const
export const rideOf = (code: string | null | undefined) => RIDES.find((r) => r.code === code)
/** A category that looks like transport: by its icon or its name. */
export const isTransport = (c: { icon: string; name: string } | undefined) => !!c && (c.icon === 'car' || c.icon === 'bus' || /transport|uber|\b99\b|corrida|t[aá]xi|ride|mobilidade/i.test(c.name))
