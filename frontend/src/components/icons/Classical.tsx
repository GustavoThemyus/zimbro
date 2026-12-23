import type { SVGProps } from 'react'
import { ATLAS_PATH, ATLAS_T, DISC_PATH, DISC_T } from './classicalArt'

const limb = (d: string, w: number) => <path d={d} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />

/**
 * Discobolus (Myron): body coiled forward, disc arm swung far back, free arm down to the knee, head turned to the disc.
 * Own silhouette drawn on a 64 grid from the classic pose; limbs are round-capped tubes so it reads as a statue at small sizes.
 */
export function DiscobolusMini() {
  return (
    <>
      <circle cx="46.4" cy="14" r="4.3" fill="currentColor" />
      {limb('M41.5 15.5 C37.5 22 33.5 28 30.5 33', 8.4)}
      {limb('M39.5 11.8 C32 7 22 5.4 14.5 6.6', 3.4)}
      <ellipse cx="11" cy="8.2" rx="5.6" ry="3.3" transform="rotate(-38 11 8.2)" fill="currentColor" />
      {limb('M42.4 18.4 C44.4 26.5 42.6 35 39.4 44.5', 3.6)}
      <circle cx="29" cy="33.6" r="5" fill="currentColor" />
      {limb('M30.5 35 C35.5 38.4 40 41 39.6 46.4 L36.6 58.6', 5.6)}
      {limb('M27 35 C21 39.5 18.2 44.2 17.6 48.4 L13.4 58.6', 5.2)}
      <ellipse cx="37.4" cy="60.4" rx="4.2" ry="2" fill="currentColor" />
      <ellipse cx="13.2" cy="60.4" rx="4" ry="2" fill="currentColor" />
    </>
  )
}

/**
 * Atlas: kneeling and bent under an armillary sphere, both arms raised to steady it, head low and forward.
 */
export function AtlasMini() {
  return (
    <>
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <circle cx="32" cy="18.5" r="13" strokeWidth="1.7" />
        <ellipse cx="32" cy="18.5" rx="13" ry="4.6" strokeWidth="1" />
        <ellipse cx="32" cy="18.5" rx="5.2" ry="13" strokeWidth="1" />
        <path d="M21 10.5 C26 14 38 14 43 10.5 M21 26.5 C26 23 38 23 43 26.5" strokeWidth="0.9" />
      </g>
      <circle cx="40.2" cy="36.6" r="3" fill="currentColor" />
      {limb('M34 34.5 C31 40 28 44 25.6 48', 8)}
      {limb('M27.4 35.4 C23.6 31.8 21 28 19.6 24.6', 3.4)}
      {limb('M37 33.6 C41 31 44 28 45.4 24.4', 3.4)}
      {limb('M25.6 48 C32 48 38 48.4 41 52 L42 58.4', 5.6)}
      {limb('M25.2 49.4 C20 53 14 56 9.6 58', 5)}
      <ellipse cx="43" cy="60.4" rx="4.4" ry="2" fill="currentColor" />
    </>
  )
}

/** Detailed line art (the owner's drawings). Fine strokes: only worth it from about 120 px up. */
export function AtlasShape({ detail = false }: { detail?: boolean }) {
  return detail ? <path d={ATLAS_PATH} transform={ATLAS_T} fill="currentColor" fillRule="evenodd" /> : <AtlasMini />
}
export function DiscobolusShape({ detail = false }: { detail?: boolean }) {
  return detail ? <path d={DISC_PATH} transform={DISC_T} fill="currentColor" fillRule="evenodd" /> : <DiscobolusMini />
}

type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>

function wrap(Shape: (p: { detail?: boolean }) => React.ReactElement) {
  return function Icon({ size = 24, ...rest }: IconProps) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden {...rest}>
        <Shape detail={size >= 120} />
      </svg>
    )
  }
}

export const Atlas = wrap(AtlasShape)
export const Discobolus = wrap(DiscobolusShape)
