import { useEffect, useRef, useState } from 'react'

// same curve and length as the bars and the chart line (--ease-out, --dur-open in index.css)
const MS = 450
const P1x = 0.2, P1y = 0.8, P2x = 0.2, P2y = 1
const bez = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
/** y of cubic-bezier(.2,.8,.2,1) at time x (bisection on x(t); 20 steps is far below a pixel). */
function ease(x: number): number {
  let lo = 0, hi = 1
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2
    if (bez(mid, P1x, P2x) < x) lo = mid
    else hi = mid
  }
  return bez((lo + hi) / 2, P1y, P2y)
}

/**
 * Shows `value`, counting up to it: from 0 when the number first appears, and from the old value when it
 * changes. Same 700ms ease as the bars. `decimals` is how many places to keep while counting (money uses 2).
 * Reduced motion shows the value at once.
 */
export function useCountUp(value: number, decimals = 0): number {
  const [shown, setShown] = useState(0)
  // what is on screen right now: a count cut short (new value, remount) picks up from here
  const onScreen = useRef(0)
  useEffect(() => {
    const start = onScreen.current
    if (start === value) return
    // reduced motion: a zero-length count, so the value lands on the next frame
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : MS
    const k = 10 ** decimals
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = ms ? Math.min(1, (now - t0) / ms) : 1
      onScreen.current = p < 1 ? Math.round((start + (value - start) * ease(p)) * k) / k : value
      setShown(onScreen.current)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, decimals])
  return shown
}
