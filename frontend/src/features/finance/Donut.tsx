import { styled } from 'styled-system/jsx'
import { Eyebrow } from '../../components/ui'

export interface DonutSlice { key: string; label: string; color: string; value: number }

/** Pie/donut chart in plain SVG. Each slice uses its category colour; the legend repeats the colour as a dot. */
export function Donut({ slices, total, format }: { slices: DonutSlice[]; total: string; format: (v: number) => string }) {
  const sum = slices.reduce((n, s) => n + s.value, 0)
  const R = 54, C = 2 * Math.PI * R
  let offset = 0
  return (
    <styled.div display="flex" flexDirection={{ base: 'column', sm: 'row' }} alignItems="center" gap="5">
      <svg width="160" height="160" viewBox="0 0 140 140" role="img" aria-label={slices.map((s) => `${s.label} ${format(s.value)}`).join(', ')}>
        <g transform="rotate(-90 70 70)">
          {sum > 0 && slices.map((s) => {
            const len = (s.value / sum) * C
            const el = <circle key={s.key} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="18" strokeDasharray={`${Math.max(0, len - (slices.length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-offset} />
            offset += len
            return el
          })}
        </g>
        <text x="70" y="74" textAnchor="middle" fontSize="13" fill="currentColor" style={{ fontFamily: 'var(--fonts-body)' }}>{total}</text>
      </svg>
      <styled.ul listStyle="none" p="0" m="0" display="flex" flexDirection="column" gap="2" flex="1" w="full">
        {slices.map((s) => (
          <styled.li key={s.key} display="flex" alignItems="center" gap="3" fontSize="sm">
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 9999, background: s.color, flexShrink: 0 }} />
            <styled.span flex="1" truncate>{s.label}</styled.span>
            <Eyebrow>{Math.round((s.value / (sum || 1)) * 100)}%</Eyebrow>
            <styled.span color="muted">{format(s.value)}</styled.span>
          </styled.li>
        ))}
      </styled.ul>
    </styled.div>
  )
}
