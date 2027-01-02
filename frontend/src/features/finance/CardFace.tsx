import { useRef, type PointerEvent } from 'react'
import type { CardNetwork, FinAccount, FinCard } from '../../lib/types'
import { BankMark } from '../../components/BankMark'
import { cardBank } from './institutions'

/** A network's mark drawn in plain shapes and type (no image files), white on the card. */
/** named: Mastercard's circles get its name under them, as on the card itself (the big card face). */
export function NetworkMark({ network, height = 14, named }: { network: CardNetwork | null; height?: number; named?: boolean }) {
  if (!network || network === 'OTHER') return null
  const h = height
  if (network === 'MASTERCARD') {
    const circles = (
      <svg aria-hidden width={h * 1.62} height={h} viewBox="0 0 34 21"><circle cx="10.5" cy="10.5" r="10.5" fill="#eb001b" /><circle cx="23.5" cy="10.5" r="10.5" fill="#f79e1b" />
        <path d="M17 2.3a10.5 10.5 0 0 1 0 16.4a10.5 10.5 0 0 1 0-16.4z" fill="#ff5f00" /></svg>
    )
    return named ? <span aria-hidden className="net-mc">{circles}<span style={{ fontSize: Math.max(8, h * 0.36) }}>mastercard</span></span> : circles
  }
  const text = { VISA: 'VISA', ELO: 'elo', AMEX: 'AMEX', HIPERCARD: 'Hipercard' }[network]
  return (
    <span aria-hidden className={`net-mark net-${network.toLowerCase()}`} style={{ fontSize: h * (network === 'HIPERCARD' ? 0.78 : network === 'ELO' ? 1.05 : 0.86), lineHeight: `${h}px` }}>{text}</span>
  )
}

/**
 * Engraved guilloche drawn in code (no image): rings fanning from two off-card centres and a band of waves,
 * in the card's own ink at low opacity. `lite` draws fewer lines for the list thumbnail.
 */
function CardPattern({ lite }: { lite?: boolean }) {
  const rings = lite ? 7 : 22
  const waves = lite ? 0 : 9
  return (
    <svg className="card-face-pattern" aria-hidden viewBox="0 0 856 540" preserveAspectRatio="xMidYMid slice">
      <g fill="none" stroke="currentColor" strokeWidth={lite ? 8 : 2}>
        {Array.from({ length: rings }, (_, i) => <circle key={`a${i}`} cx="760" cy="-60" r={120 + i * (lite ? 70 : 26)} />)}
        {Array.from({ length: rings }, (_, i) => <circle key={`b${i}`} cx="-80" cy="620" r={140 + i * (lite ? 70 : 26)} />)}
        {Array.from({ length: waves }, (_, i) => {
          const y = 300 + i * 14
          return <path key={`w${i}`} d={`M0 ${y} C 140 ${y - 60}, 280 ${y + 60}, 428 ${y} S 716 ${y - 60}, 856 ${y}`} />
        })}
      </g>
    </svg>
  )
}

/** The EMV chip with its contact lines, and the contactless waves beside it. */
function Chip() {
  return (
    <span className="card-face-chiprow" aria-hidden>
      <svg className="card-face-chip" viewBox="0 0 48 36">
        <defs><linearGradient id="cf-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3e2a6" /><stop offset=".5" stopColor="#cfae62" /><stop offset="1" stopColor="#9c7a36" /></linearGradient></defs>
        <rect x="0.5" y="0.5" width="47" height="35" rx="7" fill="url(#cf-gold)" stroke="rgba(0,0,0,.25)" />
        <g fill="none" stroke="rgba(60,40,10,.45)" strokeWidth="1.1">
          <path d="M0 12h15M0 24h15M33 12h15M33 24h15M15 0v36M33 0v36" /><rect x="15" y="9" width="18" height="18" rx="4" />
        </g>
      </svg>
      <svg className="card-face-nfc" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M8 7.5a6.5 6.5 0 0 1 0 9M11.5 5a10 10 0 0 1 0 14M15 2.8a13.5 13.5 0 0 1 0 18.4" />
      </svg>
    </span>
  )
}

/**
 * The card drawn as a card (85.6 × 54 mm): its bank's colour with an engraved pattern, the bank mark, chip, network and last digits.
 * `sm` is a thumbnail for lists; `lg` heads the card's own screen, with a metal sheen that follows the pointer.
 */
export function CardFace({ card, accounts, size = 'sm' }: { card: FinCard; accounts: FinAccount[]; size?: 'sm' | 'lg' }) {
  const bank = cardBank(card, accounts)
  const bg = bank?.bg ?? card.color
  const fg = bank?.fg ?? '#ffffff'
  const el = useRef<HTMLDivElement>(null)
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = el.current?.getBoundingClientRect()
    if (!r || !el.current) return
    el.current.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`)
    el.current.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`)
  }
  const leave = () => { el.current?.style.removeProperty('--mx'); el.current?.style.removeProperty('--my') }
  if (size === 'sm') return (
    <span aria-hidden className="card-face card-face-sm" style={{ backgroundColor: bg, color: fg }}>
      <CardPattern lite />
      {bank && <BankMark inst={bank} size={14} />}
      <span className="card-face-net"><NetworkMark network={card.network} height={8} /></span>
    </span>
  )
  return (
    <div ref={el} onPointerMove={move} onPointerLeave={leave} className="card-face card-face-lg" style={{ backgroundColor: bg, color: fg }} role="img"
      aria-label={[card.name, bank?.name, card.network && card.network !== 'OTHER' ? card.network : null, card.last4 ? `final ${card.last4}` : null].filter(Boolean).join(', ')}>
      <CardPattern />
      <div className="card-face-top">
        {bank && <BankMark inst={bank} size={30} />}
        <span className="card-face-name">{card.name}</span>
      </div>
      <Chip />
      <div className="card-face-bottom">
        <span className="card-face-digits">{card.last4 ? `•••• ${card.last4}` : ''}</span>
        <NetworkMark network={card.network} height={22} named />
      </div>
    </div>
  )
}
