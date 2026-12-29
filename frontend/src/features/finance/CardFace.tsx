import type { CardNetwork, FinAccount, FinCard } from '../../lib/types'
import { BankMark } from '../../components/BankMark'
import { institutionOf, type Institution } from './institutions'

export const NETWORKS: CardNetwork[] = ['VISA', 'MASTERCARD', 'ELO', 'AMEX', 'HIPERCARD', 'OTHER']

/** The card's bank: its own, or the account's. */
export const cardBank = (card: Pick<FinCard, 'institution' | 'accountId'>, accounts: FinAccount[]): Institution | undefined =>
  institutionOf(card.institution) ?? institutionOf(accounts.find((a) => a.id === card.accountId)?.institution)

/** A network's mark drawn in plain shapes and type (no image files), white on the card. */
export function NetworkMark({ network, height = 14 }: { network: CardNetwork | null; height?: number }) {
  if (!network || network === 'OTHER') return null
  const h = height
  if (network === 'MASTERCARD') return (
    <svg aria-hidden width={h * 1.62} height={h} viewBox="0 0 34 21"><circle cx="10.5" cy="10.5" r="10.5" fill="#eb001b" /><circle cx="23.5" cy="10.5" r="10.5" fill="#f79e1b" />
      <path d="M17 2.3a10.5 10.5 0 0 1 0 16.4a10.5 10.5 0 0 1 0-16.4z" fill="#ff5f00" /></svg>
  )
  const text = { VISA: 'VISA', ELO: 'elo', AMEX: 'AMEX', HIPERCARD: 'Hipercard' }[network]
  return (
    <span aria-hidden className={`net-mark net-${network.toLowerCase()}`} style={{ fontSize: h * (network === 'HIPERCARD' ? 0.78 : network === 'ELO' ? 1.05 : 0.86), lineHeight: `${h}px` }}>{text}</span>
  )
}

/**
 * The card drawn as a card (85.6 × 54 mm): its bank's colour, the bank mark, the network and the last digits.
 * `sm` is a thumbnail for lists; `lg` heads the card's own screen.
 */
export function CardFace({ card, accounts, size = 'sm' }: { card: FinCard; accounts: FinAccount[]; size?: 'sm' | 'lg' }) {
  const bank = cardBank(card, accounts)
  const bg = bank?.bg ?? card.color
  const fg = bank?.fg ?? '#ffffff'
  if (size === 'sm') return (
    <span aria-hidden className="card-face card-face-sm" style={{ backgroundColor: bg, color: fg }}>
      {bank && <BankMark inst={bank} size={14} />}
      <span className="card-face-net"><NetworkMark network={card.network} height={8} /></span>
    </span>
  )
  return (
    <div className="card-face card-face-lg" style={{ backgroundColor: bg, color: fg }} role="img" aria-label={[card.name, bank?.name, card.network && card.network !== 'OTHER' ? card.network : null, card.last4 ? `final ${card.last4}` : null].filter(Boolean).join(', ')}>
      <div className="card-face-top">
        {bank && <BankMark inst={bank} size={30} />}
        <span className="card-face-name">{card.name}</span>
      </div>
      <span className="card-face-chip" />
      <div className="card-face-bottom">
        <span className="card-face-digits">{card.last4 ? `•••• ${card.last4}` : ''}</span>
        <NetworkMark network={card.network} height={20} />
      </div>
    </div>
  )
}
