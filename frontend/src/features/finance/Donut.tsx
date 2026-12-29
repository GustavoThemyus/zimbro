import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CaretRight } from '@phosphor-icons/react'
import { styled } from 'styled-system/jsx'
import { Eyebrow } from '../../components/ui'

export interface DonutSlice { key: string; label: string; color: string; value: number }

/**
 * Donut chart in plain SVG, one slice per category in its colour. Pointing at a slice (or its legend line) grows it and
 * puts its name, amount and share in the middle; choosing one calls `onSelect` (the summary lists that category's entries).
 */
export function Donut({ slices, total, format, onSelect }: { slices: DonutSlice[]; total: string; format: (v: number) => string; onSelect?: (s: DonutSlice) => void }) {
  const { t } = useTranslation()
  const [active, setActive] = useState<string | null>(null)
  const sum = slices.reduce((n, s) => n + s.value, 0)
  const R = 54
  // each slice is its own arc path (not a dashed circle), so pointing at it hits that slice and no other
  const gap = slices.length > 1 ? 0.03 : 0
  const arcs = slices.reduce<{ s: DonutSlice; from: number; to: number }[]>((out, s) => {
    const from = out.length ? out[out.length - 1].to : 0
    return [...out, { s, from, to: from + (sum > 0 ? (s.value / sum) * 2 * Math.PI : 0) }]
  }, [])
  const at = (a: number) => `${(70 + R * Math.sin(a)).toFixed(2)} ${(70 - R * Math.cos(a)).toFixed(2)}`
  const arc = (from: number, to: number) => {
    const a = from + gap / 2, b = Math.max(a + 0.001, to - gap / 2)
    if (b - a >= 2 * Math.PI - 0.002) return `M ${at(0)} A ${R} ${R} 0 1 1 ${at(Math.PI)} A ${R} ${R} 0 1 1 ${at(0)}`
    return `M ${at(a)} A ${R} ${R} 0 ${b - a > Math.PI ? 1 : 0} 1 ${at(b)}`
  }
  const on = slices.find((s) => s.key === active)
  const pct = (v: number) => Math.round((v / (sum || 1)) * 100)
  const pick = (s: DonutSlice) => onSelect?.(s)
  return (
    <styled.div display="flex" flexDirection={{ base: 'column', sm: 'row' }} alignItems="center" gap="5">
      <svg width="168" height="168" viewBox="0 0 140 140" className="donut" onMouseLeave={() => setActive(null)}
        role={onSelect ? 'group' : 'img'} aria-label={slices.map((s) => `${s.label} ${format(s.value)}`).join(', ')}>
        <g>
          {sum > 0 && arcs.map(({ s, from, to }) => (
            <path key={s.key} d={arc(from, to)} fill="none" stroke={s.color} className="donut-slice" data-active={active === s.key || undefined} data-dim={(active && active !== s.key) || undefined}
              tabIndex={onSelect ? 0 : undefined} role={onSelect ? 'button' : undefined} aria-label={onSelect ? `${s.label}, ${format(s.value)}, ${pct(s.value)}%` : undefined}
              onMouseEnter={() => setActive(s.key)} onFocus={() => setActive(s.key)} onBlur={() => setActive(null)}
              onClick={() => pick(s)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(s) } }} />
          ))}
        </g>
        {on ? (
          <>
            <text x="70" y="60" textAnchor="middle" fontSize="9" fill="var(--colors-muted)" style={{ fontFamily: 'var(--fonts-body)' }}>{on.label.length > 18 ? `${on.label.slice(0, 17)}…` : on.label}</text>
            <text x="70" y="75" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" style={{ fontFamily: 'var(--fonts-body)' }}>{format(on.value)}</text>
            <text x="70" y="89" textAnchor="middle" fontSize="9" fill="var(--colors-muted)" style={{ fontFamily: 'var(--fonts-body)' }}>{pct(on.value)}%</text>
          </>
        ) : <text x="70" y="74" textAnchor="middle" fontSize="13" fill="currentColor" style={{ fontFamily: 'var(--fonts-body)' }}>{total}</text>}
      </svg>
      <styled.ul listStyle="none" p="0" m="0" display="flex" flexDirection="column" gap="0.5" flex="1" w="full">
        {slices.map((s) => {
          const inner = <>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 9999, background: s.color, flexShrink: 0 }} />
            <styled.span flex="1" truncate>{s.label}</styled.span>
            <Eyebrow>{pct(s.value)}%</Eyebrow>
            <styled.span color="muted" fontVariantNumeric="tabular-nums">{format(s.value)}</styled.span>
          </>
          return (
            <li key={s.key} onMouseEnter={() => setActive(s.key)} onMouseLeave={() => setActive(null)}>
              {onSelect ? (
                <styled.button type="button" onClick={() => pick(s)} onFocus={() => setActive(s.key)} onBlur={() => setActive(null)} aria-label={t('finance.slice.open', { name: s.label })}
                  className="edge-row" display="flex" alignItems="center" gap="3" w="full" minH="36px" px="2" mx="-2" borderRadius="control" bg="transparent" borderWidth="0" cursor="pointer" color="inherit" fontSize="sm" textAlign="left"
                  style={{ width: 'calc(100% + 16px)' }}>
                  {inner}<CaretRight size={14} weight="light" aria-hidden style={{ color: 'var(--colors-muted)', flexShrink: 0 }} />
                </styled.button>
              ) : <styled.div display="flex" alignItems="center" gap="3" minH="32px" fontSize="sm">{inner}</styled.div>}
            </li>
          )
        })}
      </styled.ul>
    </styled.div>
  )
}
