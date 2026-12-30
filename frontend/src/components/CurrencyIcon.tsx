import { CURRENCY_GLYPHS } from './currencyGlyphs'

/**
 * Bounding box of each glyph in its 32-unit grid [x, y, w, h], measured with getBBox() after
 * `node scripts/build-currency-icons.mjs` (re-measure if the glyphs are regenerated).
 * Each glyph gets its own viewBox, so all of them sit optically centred at the same size.
 */
const BOX: Record<string, [number, number, number, number]> = {
  BTC: [8.16, 6, 15.07, 19.95],
  ETH: [9, 4, 15, 24],
  LTC: [9, 8, 14, 16],
  SOL: [7, 9, 18, 14],
  USDT: [6.3, 7.82, 19.32, 17.79],
  BRL: [5.17, 7.48, 21.61, 17],
  USD: [9.39, 5, 13.2, 22],
  EUR: [8.48, 6.48, 15.07, 18.99],
}
/** Tall, narrow marks read larger than wide ones at the same box: pull them in a little. */
const OPTICAL: Record<string, number> = { ETH: 1.04, USD: 1.04, BRL: 0.94 }
/** The Bitcoin mark is drawn tilted 14°; stand it upright so it lines up with the other letters. */
const TILT: Record<string, number> = { BTC: -14 }

function viewBox(code: string) {
  const [x, y, w, h] = BOX[code]
  const side = Math.max(w, h) * (OPTICAL[code] ?? 1)
  const cx = x + w / 2, cy = y + h / 2
  return `${cx - side / 2} ${cy - side / 2} ${side} ${side}`
}

/** Monochrome currency mark: one glyph in currentColor inside a hairline circle. Same weight for fiat and crypto. */
export function CurrencyIcon({ code, size = 28 }: { code: string; size?: 20 | 24 | 28 | 32 | number }) {
  const glyph = CURRENCY_GLYPHS[code]
  const inner = Math.round(size * 0.54)
  return (
    <span aria-hidden className="currency-icon" style={{ width: size, height: size }}>
      {glyph && BOX[code]
        ? <svg width={inner} height={inner} viewBox={viewBox(code)} fill="currentColor"><path fillRule="evenodd" d={glyph} transform={TILT[code] ? `rotate(${TILT[code]} ${BOX[code][0] + BOX[code][2] / 2} ${BOX[code][1] + BOX[code][3] / 2})` : undefined} /></svg>
        : <span style={{ fontSize: size * 0.36, fontWeight: 600 }}>{code.slice(0, 3)}</span>}
    </span>
  )
}
