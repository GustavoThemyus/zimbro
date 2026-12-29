import type { FinRecurrence } from '../../lib/types'

/** What a recurring charge costs in an average month: weekly ×52/12, yearly ÷12. */
export const monthlyCost = (r: Pick<FinRecurrence, 'amount' | 'frequency'>) =>
  r.frequency === 'WEEKLY' ? (r.amount * 52) / 12 : r.frequency === 'YEARLY' ? r.amount / 12 : r.amount

/** Ride apps a transport expense can name; their marks live in /brands. */
export const RIDES = [{ code: 'UBER', file: 'uber', name: 'Uber' }, { code: 'NINETY9', file: '99', name: '99' }, { code: 'INDRIVE', file: 'indrive', name: 'inDrive' }] as const
export const rideOf = (code: string | null | undefined) => RIDES.find((r) => r.code === code)
/** A category that looks like transport: by its icon or its name. */
export const isTransport = (c: { icon: string; name: string } | undefined) => !!c && (c.icon === 'car' || c.icon === 'bus' || /transport|uber|\b99\b|corrida|t[aá]xi|ride|mobilidade/i.test(c.name))

/** Known services a subscription can name, for their logo (in /subs, Zimbro's own in /brand). Grouped as the picker shows them. */
export const SERVICES = [
  { key: 'netflix', name: 'Netflix' }, { key: 'primevideo', name: 'Prime Video' }, { key: 'prime', name: 'Amazon Prime' }, { key: 'disneyplus', name: 'Disney+' },
  { key: 'max', name: 'Max' }, { key: 'appletv', name: 'Apple TV+' }, { key: 'clarotv', name: 'Claro tv+' }, { key: 'meliplus', name: 'Meli+' },
  { key: 'youtube', name: 'YouTube Premium' }, { key: 'spotify', name: 'Spotify' }, { key: 'applemusic', name: 'Apple Music' }, { key: 'appleone', name: 'Apple One' },
  { key: 'icloud', name: 'iCloud+' }, { key: 'googleone', name: 'Google One' }, { key: 'm365', name: 'Microsoft 365' },
  { key: 'chatgpt', name: 'ChatGPT' }, { key: 'claude', name: 'Claude' }, { key: 'gemini', name: 'Gemini' }, { key: 'grok', name: 'Grok' }, { key: 'metaai', name: 'Meta AI' },
  { key: 'muse', name: 'Muse' }, { key: 'cursor', name: 'Cursor' },
  { key: 'gamepass', name: 'Xbox Game Pass' }, { key: 'psplus', name: 'PlayStation Plus' }, { key: 'discord', name: 'Discord Nitro' },
  { key: 'x', name: 'X Premium' }, { key: 'instagram', name: 'Instagram' }, { key: 'zimbro', name: 'Zimbro' },
] as const
export const serviceOf = (key: string | null | undefined) => SERVICES.find((s) => s.key === key)
export const serviceLogo = (key: string) => (key === 'zimbro' ? '/brand/icon-dark-192.png' : `/subs/${key}.webp`)
