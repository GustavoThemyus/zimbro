import type { CardNetwork, FinAccount, FinCard } from '../../lib/types'

/** Banks and payment institutions an account can belong to. `logo`: a one-colour mark in /banks (Simple Icons, CC0); `img`: a full round picture /banks/<code>.webp; without either, a monogram. */
export interface Institution { code: string; name: string; bg: string; fg: string; logo?: boolean; img?: boolean; mono?: string }

export const INSTITUTIONS: Institution[] = [
  { code: 'nubank', name: 'Nubank', bg: '#820ad1', fg: '#ffffff', logo: true },
  { code: 'c6', name: 'C6 Bank', bg: '#1c1c1c', fg: '#ffffff', img: true },
  { code: 'itau', name: 'Itaú', bg: '#ec7000', fg: '#ffffff', mono: 'itaú', img: true },
  { code: 'bradesco', name: 'Bradesco', bg: '#cc092f', fg: '#ffffff', img: true },
  { code: 'santander', name: 'Santander', bg: '#ec0000', fg: '#ffffff', img: true },
  { code: 'inter', name: 'Inter', bg: '#ff7a00', fg: '#ffffff', mono: 'inter', img: true },
  { code: 'bb', name: 'Banco do Brasil', bg: '#fcfc30', fg: '#465eff', img: true },
  { code: 'caixa', name: 'Caixa', bg: '#005ca9', fg: '#ffffff', img: true },
  { code: 'btg', name: 'BTG Pactual', bg: '#0d1d3a', fg: '#ffffff', img: true },
  { code: 'neon', name: 'Neon', bg: '#00a5f4', fg: '#ffffff', img: true },
  { code: 'revolut', name: 'Revolut', bg: '#191c1f', fg: '#ffffff', logo: true },
  { code: 'wise', name: 'Wise', bg: '#9fe870', fg: '#163300', logo: true },
  { code: 'nomad', name: 'Nomad', bg: '#ffd60a', fg: '#111111', img: true },
  { code: 'arq', name: 'ARQ', bg: '#111111', fg: '#ffffff', img: true },
  { code: 'etherfi', name: 'Ether.fi', bg: '#5b4bff', fg: '#ffffff', img: true },
  { code: 'binance', name: 'Binance', bg: '#f0b90b', fg: '#111111', logo: true },
  { code: 'mercadopago', name: 'Mercado Pago', bg: '#00b1ea', fg: '#ffffff', logo: true },
  { code: 'picpay', name: 'PicPay', bg: '#21c25e', fg: '#ffffff', logo: true },
  { code: 'paypal', name: 'PayPal', bg: '#002991', fg: '#ffffff', logo: true },
]

export const institutionOf = (code: string | null | undefined) => (code ? INSTITUTIONS.find((i) => i.code === code) : undefined)

export const NETWORKS: CardNetwork[] = ['VISA', 'MASTERCARD', 'ELO', 'AMEX', 'HIPERCARD', 'OTHER']

/** The card's bank: its own, or the account's. */
export const cardBank = (card: Pick<FinCard, 'institution' | 'accountId'>, accounts: FinAccount[]): Institution | undefined =>
  institutionOf(card.institution) ?? institutionOf(accounts.find((a) => a.id === card.accountId)?.institution)
