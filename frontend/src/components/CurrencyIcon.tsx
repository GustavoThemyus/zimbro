import { styled } from 'styled-system/jsx'
import { CRYPTO_GLYPHS } from './currencyGlyphs'

const symbol: Record<string, string> = { BRL: 'R$', USD: '$', EUR: '€' }

/** Monochrome currency mark in a rounded square ring, in line with the guide (no brand colours). */
export function CurrencyIcon({ code, size = 28 }: { code: string; size?: number }) {
  const glyph = CRYPTO_GLYPHS[code]
  return (
    <styled.span display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" borderRadius="control"
      color="gray.11" fontFamily="mono" fontWeight="500" aria-hidden
      style={{ width: size, height: size, boxShadow: '0 0 0 1px var(--colors-hairline-strong)', fontSize: size * (symbol[code]?.length > 1 ? 0.34 : 0.46) }}>
      {glyph ? (
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32" fill="currentColor"><path fillRule="evenodd" d={glyph} /></svg>
      ) : (
        symbol[code] ?? code.slice(0, 2)
      )}
    </styled.span>
  )
}
