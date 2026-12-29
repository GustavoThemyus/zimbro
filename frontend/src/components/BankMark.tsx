import type { Institution } from '../features/finance/institutions'

/** A bank's round mark: its picture, its logo in the brand colours, or its short name when there is neither. */
export function BankMark({ inst, size = 36 }: { inst: Institution; size?: number }) {
  const text = inst.mono ?? inst.name.slice(0, 1)
  if (inst.img) return <img aria-hidden alt="" src={`/banks/${inst.code}.webp`} className="bank-mark" width={size} height={size} style={{ width: size, height: size, background: inst.bg }} />
  return (
    <span aria-hidden className="bank-mark" style={{ width: size, height: size, background: inst.bg, color: inst.fg }}>
      {inst.logo
        ? <span className="bank-mark-logo" style={{ background: inst.fg, maskImage: `url(/banks/${inst.code}.svg)`, WebkitMaskImage: `url(/banks/${inst.code}.svg)` }} />
        : <span style={{ fontSize: size * (text.length <= 2 ? 0.38 : text.length === 3 ? 0.3 : 0.25) }}>{text}</span>}
    </span>
  )
}
