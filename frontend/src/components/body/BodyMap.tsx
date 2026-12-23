import { useTranslation } from 'react-i18next'

/**
 * Original muscle map: a plain, generic figure seen from the front and from the back. Shapes are simple curves drawn for Zimbro.
 * The muscles an exercise mainly works are filled with the accent; the ones that help, with a lighter accent.
 * Each half is drawn once (the viewer's left) and mirrored.
 */
export const MUSCLES = ['chest', 'delts_front', 'delts_side', 'delts_rear', 'biceps', 'triceps', 'forearms', 'abs', 'obliques',
  'traps', 'lats', 'upper_back', 'lower_back', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'] as const
export type Muscle = (typeof MUSCLES)[number]

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`
const ell = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`

type Shape = [Muscle | null, string]
const DELT_SIDE = 'M31.5 36.5C25.5 36.8 21.6 41 21.2 47.5C21 51.5 21.8 55 23 57.5C24 52 25.8 46.5 29.6 41.6Z'
const FOREARM = 'M23.4 83.2C21 90.4 19.6 99 20 107.6L23.8 108.6C25.8 100.6 28 92 29.2 84.2C27.2 82.4 25 82.4 23.4 83.2Z'
const HAND = ell(21.6, 114.6, 3.2, 5.2)
const FOOT = ell(41.6, 203.6, 4.6, 3.2)

const FRONT: Shape[] = [
  [null, HAND], [null, ell(41, 161.2, 4.4, 3.4)], [null, FOOT],
  [null, 'M36 103.5C40 106 45 107.5 50 108L50 118C45 118 39 116.5 34.4 114.6C34.6 110.4 35.2 106.6 36 103.5Z'],
  [null, 'M40.4 166.2C41.4 176 41.6 188 41.4 198L42.4 198C42.2 188 42 176 42.6 166.2Z'],
  ['traps', 'M44.5 29C42.5 32.5 38.5 34.8 33.5 36.2C36 37.6 39.5 38 42.5 37.4C44.5 35.6 45.6 33 45.8 30Z'],
  ['delts_side', DELT_SIDE],
  ['delts_front', 'M32.8 37.6C30.2 41.5 27.4 46.8 25.4 56.5C28.4 55.6 30.8 52.4 32.4 48.6C33.4 45.6 34 42 34 38.6Z'],
  ['chest', 'M35.6 38.8C40.5 38 46 38.2 49.4 39.4L49.4 56.5C45 60.5 38.6 60.8 34.4 57C33 52.5 33.4 45 35.6 38.8Z'],
  ['biceps', 'M24.6 59.6C23 66 23 73.5 24.8 79.6C26.8 81 29 80.4 30.2 78.4C31.2 72.4 31.2 65.4 29.8 59.2C28 58 26.2 58.4 24.6 59.6Z'],
  ['forearms', FOREARM],
  ['abs', rr(43.4, 61, 6, 7.6, 1.6)], ['abs', rr(43.4, 69.6, 6, 7.6, 1.6)], ['abs', rr(43.6, 78.2, 5.8, 7.6, 1.6)],
  ['abs', 'M44 86.8L49.4 86.8L49.4 103.5C46.6 101.8 44.6 96.6 44 86.8Z'],
  ['obliques', 'M34.6 60C37.4 61.8 40.4 62.3 42.2 62L42.4 86C42.6 92.5 41 98.5 39.2 103C37.2 99 35.8 91.5 35.3 83.5C34.8 75.5 34 67 34.6 60Z'],
  ['quads', 'M34.8 116.6C32.8 125.6 32.9 140.6 35 154.6C37.2 158.6 41.2 159.4 43.8 157.4C46.4 148.4 47.8 132.4 47.2 120.4C43.2 119.2 38.6 118.2 34.8 116.6Z'],
  ['adductors', 'M47.9 120L49.6 121.5L49.4 143C47.9 138 47.3 129 47.9 120Z'],
  ['calves', 'M37.2 165.4C35.6 172.4 35.9 182.4 37.6 192.4L40 197.4C40.9 188.4 41.3 176.4 40.4 166.2Z'],
  ['calves', 'M42.6 166.2C44.6 172.4 45.6 182.4 44.6 192.4L43.2 197.4C42.2 188.4 41.8 176.4 42.6 166.2Z'],
]
const BACK: Shape[] = [
  [null, HAND], [null, ell(41, 160.6, 4.4, 3)], [null, FOOT],
  [null, 'M38.6 188.4C39.4 192.4 39.6 196.6 39.4 200.4L44 200.4C43.8 196.6 44 192.4 44.6 188.4Z'],
  ['traps', 'M50 26.5L50 70C47.6 63.5 43.6 52.5 37.4 42.6C35.8 40.4 34.2 38.8 32.6 37.6C38.6 36.2 43.6 33 46 28.4Z'],
  ['delts_side', DELT_SIDE],
  ['delts_rear', 'M32.4 38.8C29.2 41.4 27 45.6 25.6 51.6C27.4 54.4 29.6 55.6 31.8 55.2C33.6 51 35 46 36 41.8Z'],
  ['upper_back', 'M37.4 45C40.4 50 43 55.2 45.6 61L45 69.4C40.6 66 36.2 62 33.2 57.6C34.4 53 35.8 48.6 37.4 45Z'],
  ['lats', 'M32.6 60.4C36.4 65 41 68.8 45.4 72.4L46.6 91.4C44.2 95.4 41.2 98.6 39.2 100.6C36.8 92.6 34.8 83.6 33.8 75C33.2 70 32.6 65 32.6 60.4Z'],
  ['lower_back', 'M47.6 74.4L49.4 75.6L49.4 104C46.6 103.4 44.2 102 42.4 100.4C45 96.4 47.4 91.4 47.6 74.4Z'],
  ['triceps', 'M23.6 59.4C22 66 22 73.6 23.6 79.6C25.6 81 28.6 80.6 30 78.4C30.8 72.4 30.8 65.4 29.8 59.6C27.8 58 25.6 58 23.6 59.4Z'],
  ['forearms', FOREARM],
  ['glutes', 'M35.4 105.6C33.4 110.6 33.8 118.6 36.8 123.6C40.4 127 45.2 127.2 49.4 124.8L49.4 106.4C45 104.4 39.8 104 35.4 105.6Z'],
  ['hamstrings', 'M35.6 128.4C34 137.4 34.4 148.4 36.8 156.2C39.4 158.8 42.6 158.8 44.6 156.6C46.6 148.4 47.6 138.4 47.3 129.8C43.2 130.2 39.2 129.8 35.6 128.4Z'],
  ['adductors', 'M48 130.4L49.6 129.4L49.4 146.4C48.1 142.4 47.7 136.4 48 130.4Z'],
  ['calves', 'M36.6 164.4C34.6 170.4 34.9 179.4 37.6 186.4C39.6 189.4 43.6 189.4 45.1 186.4C47.1 179.4 47.1 170.4 45.1 164.4C42.1 162.9 39.1 162.9 36.6 164.4Z'],
]
const HEAD = ell(50, 14.5, 8.6, 10.6)
const NECK = 'M45.2 23.5L54.8 23.5L55.8 32.5L44.2 32.5Z'
const MIRROR = 'translate(100 0) scale(-1 1)'

const FRONT_SET = new Set<string>(FRONT.map(([m]) => m).filter(Boolean) as string[])
const BACK_SET = new Set<string>(BACK.map(([m]) => m).filter(Boolean) as string[])

/** Which side shows more of the work: primary counts double. */
export function bestView(primary: readonly string[], secondary: readonly string[]): 'front' | 'back' {
  const score = (set: Set<string>) => primary.filter((m) => set.has(m)).length * 2 + secondary.filter((m) => set.has(m)).length
  return score(BACK_SET) > score(FRONT_SET) ? 'back' : 'front'
}

function Figure({ shapes, x, fill, onToggle }: { shapes: Shape[]; x: number; fill: (m: Muscle | null) => string; onToggle?: (m: Muscle) => void }) {
  const halves = [undefined, MIRROR]
  return (
    <g transform={`translate(${x} 0)`}>
      {/* the seam: every shape slightly larger, in a darker tone, so the muscles read as separate pieces of one body */}
      <g fill="var(--body-seam)" stroke="var(--body-seam)" strokeWidth="2.6" strokeLinejoin="round">
        <path d={HEAD} /><path d={NECK} />
        {halves.map((tf, h) => <g key={h} transform={tf}>{shapes.map(([, d], i) => <path key={i} d={d} />)}</g>)}
      </g>
      <path d={HEAD} fill="var(--body-base)" /><path d={NECK} fill="var(--body-base)" />
      {halves.map((tf, h) => (
        <g key={h} transform={tf}>
          {shapes.map(([m, d], i) => (
            <path key={i} d={d} fill={fill(m)} className={m && onToggle ? 'body-hit' : undefined}
              onClick={m && onToggle ? () => onToggle(m) : undefined} />
          ))}
        </g>
      ))}
    </g>
  )
}

export function BodyMap({ primary, secondary, view = 'both', width = 160, onToggle, title }: {
  primary: readonly string[]; secondary: readonly string[]; view?: 'both' | 'front' | 'back' | 'auto'; width?: number | string
  onToggle?: (m: Muscle) => void; title?: string
}) {
  const { t } = useTranslation()
  const v = view === 'auto' ? bestView(primary, secondary) : view
  const fill = (m: Muscle | null) => !m ? 'var(--body-base)' : primary.includes(m) ? 'var(--accent)' : secondary.includes(m) ? 'var(--body-help)' : 'var(--body-muscle)'
  const label = title ?? (primary.length || secondary.length
    ? [primary.length ? t('muscles.mainly', { list: primary.map((m) => t(`muscles.${m}`)).join(', ') }) : '', secondary.length ? t('muscles.helps', { list: secondary.map((m) => t(`muscles.${m}`)).join(', ') }) : ''].filter(Boolean).join('. ')
    : t('muscles.unknown'))
  const w = v === 'both' ? 206 : 100
  return (
    <svg viewBox={`-3 -1 ${w} 211`} width={width} style={{ display: 'block', height: 'auto', overflow: 'visible' }}
      role={onToggle ? undefined : 'img'} aria-label={onToggle ? undefined : label} aria-hidden={onToggle ? true : undefined}>
      {(v === 'both' || v === 'front') && <Figure shapes={FRONT} x={0} fill={fill} onToggle={onToggle} />}
      {(v === 'both' || v === 'back') && <Figure shapes={BACK} x={v === 'both' ? 103 : 0} fill={fill} onToggle={onToggle} />}
    </svg>
  )
}
