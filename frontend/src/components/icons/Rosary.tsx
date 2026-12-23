import { forwardRef } from 'react'
import type { Icon, IconProps } from '@phosphor-icons/react'

/** Rosary drawn in Phosphor's grid (256) and stroke weights, so it sits beside the other habit icons. Original drawing. */
const STROKE: Record<string, number> = { thin: 8, light: 12, regular: 16, bold: 24, duotone: 16, fill: 16 }

export const Rosary = forwardRef<SVGSVGElement, IconProps>(function Rosary({ size = 24, weight = 'regular', color = 'currentColor', ...rest }, ref) {
  const w = STROKE[weight as string] ?? 16
  // a loop of beads (drawn as a cord with five beads on it), the joining bead, the drop and the cross
  const beads = [200, 250, 290, 330, 20].map((deg) => {
    const a = (deg * Math.PI) / 180
    return [128 + 66 * Math.cos(a), 78 + 54 * Math.sin(a)] as const
  })
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width={size} height={size} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <ellipse cx={128} cy={78} rx={66} ry={54} />
      {beads.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={14} fill={color} stroke="none" />)}
      <circle cx={128} cy={138} r={12} fill={color} stroke="none" />
      <line x1={128} y1={150} x2={128} y2={246} />
      <line x1={100} y1={196} x2={156} y2={196} />
    </svg>
  )
}) as unknown as Icon
