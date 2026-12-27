/** Banks and payment institutions an account can belong to. `logo`: a one-colour mark in /banks (Simple Icons, CC0); without it, a monogram. */
export interface Institution { code: string; name: string; bg: string; fg: string; logo?: boolean; mono?: string }

export const INSTITUTIONS: Institution[] = [
  { code: 'nubank', name: 'Nubank', bg: '#820ad1', fg: '#ffffff', logo: true },
  { code: 'c6', name: 'C6 Bank', bg: '#1c1c1c', fg: '#ffffff', mono: 'C6' },
  { code: 'itau', name: 'Itaú', bg: '#ec7000', fg: '#ffffff', mono: 'itaú' },
  { code: 'bradesco', name: 'Bradesco', bg: '#cc092f', fg: '#ffffff', mono: 'B' },
  { code: 'santander', name: 'Santander', bg: '#ec0000', fg: '#ffffff', mono: 'S' },
  { code: 'inter', name: 'Inter', bg: '#ff7a00', fg: '#ffffff', mono: 'inter' },
  { code: 'bb', name: 'Banco do Brasil', bg: '#fcfc30', fg: '#465eff', mono: 'BB' },
  { code: 'caixa', name: 'Caixa', bg: '#005ca9', fg: '#ffffff', mono: 'CX' },
  { code: 'btg', name: 'BTG Pactual', bg: '#0d1d3a', fg: '#ffffff', mono: 'btg' },
  { code: 'neon', name: 'Neon', bg: '#00a5f4', fg: '#ffffff', mono: 'N' },
  { code: 'revolut', name: 'Revolut', bg: '#191c1f', fg: '#ffffff', logo: true },
  { code: 'wise', name: 'Wise', bg: '#9fe870', fg: '#163300', logo: true },
  { code: 'nomad', name: 'Nomad', bg: '#ffd60a', fg: '#111111', mono: 'N' },
  { code: 'arq', name: 'ARQ', bg: '#111111', fg: '#ffffff', mono: 'arq' },
  { code: 'etherfi', name: 'Ether.fi', bg: '#5b4bff', fg: '#ffffff', mono: 'e.fi' },
  { code: 'binance', name: 'Binance', bg: '#f0b90b', fg: '#111111', logo: true },
  { code: 'mercadopago', name: 'Mercado Pago', bg: '#00b1ea', fg: '#ffffff', logo: true },
  { code: 'picpay', name: 'PicPay', bg: '#21c25e', fg: '#ffffff', logo: true },
  { code: 'paypal', name: 'PayPal', bg: '#002991', fg: '#ffffff', logo: true },
]

export const institutionOf = (code: string | null | undefined) => (code ? INSTITUTIONS.find((i) => i.code === code) : undefined)
