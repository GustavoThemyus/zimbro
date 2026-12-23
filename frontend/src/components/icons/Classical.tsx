import type { SVGProps } from 'react'

/** Atlas bearing the sky: a bent figure under a globe. Single-stroke silhouette, drawn on a 32 grid. */
export function AtlasShape() {
  return (
    <>
      <circle cx="16" cy="8.5" r="6" />
      <ellipse cx="16" cy="8.5" rx="2.6" ry="6" />
      <path d="M10 8.5h12" />
      <circle cx="9.5" cy="17.5" r="1.9" />
      <path d="M11.2 19.6c2.6 1.2 5.2 2.6 6.4 5.4M13 18.5l-1.4-5.3M18.6 17.2l1.6-3.4M17.6 25l-5.6 4M17.6 25l5.4 4" />
    </>
  )
}

/** Discobolus at the instant before the throw: torso coiled, disc arm swung back. */
export function DiscobolusShape() {
  return (
    <>
      <circle cx="13.5" cy="7.5" r="2" />
      <path d="M14.6 9.8c1.2 2.6 2.4 5.4 1.8 8.2M15 11.6L23 5.4M14.4 11.8L9.6 16.4l2.6 2.6M16.4 18l-5 4.4-2.4 6M16.4 18l5 3.2 2.6 7.2" />
      <ellipse cx="24.2" cy="4.6" rx="1.4" ry="3.2" transform="rotate(32 24.2 4.6)" />
    </>
  )
}

type IconProps = { size?: number } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>

function wrap(Shape: () => React.ReactElement) {
  return function Icon({ size = 24, strokeWidth = 1.5, ...rest }: IconProps) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
        <Shape />
      </svg>
    )
  }
}

export const Atlas = wrap(AtlasShape)
export const Discobolus = wrap(DiscobolusShape)
