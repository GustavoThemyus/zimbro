import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { useMedia } from '../../lib/useMedia'

/**
 * A row that scrolls sideways. With a mouse (fine pointer that can hover) it gets a round arrow at each end that
 * moves it by most of its visible width and turns off at that end; on touch the swipe is enough, so no arrows.
 * The edges fade where there is more to see.
 */
export function ScrollRow({ children, prevLabel, nextLabel, className, gap = 6, ...rest }: {
  children: ReactNode; prevLabel: string; nextLabel: string; className?: string; gap?: number
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>) {
  const ref = useRef<HTMLDivElement>(null)
  const mouse = useMedia('(hover: hover) and (pointer: fine)')
  const [ends, setEnds] = useState({ start: true, end: true })

  const measure = useCallback(() => {
    const el = ref.current; if (!el) return
    setEnds({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    const el = ref.current; if (!el) return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    for (const c of Array.from(el.children)) ro.observe(c)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { ro.disconnect(); el.removeEventListener('scroll', measure) }
  }, [measure, children])

  const by = (dir: 1 | -1) => {
    const el = ref.current; if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className="scroll-row" data-start={ends.start} data-end={ends.end}>
      {mouse && !(ends.start && ends.end) && (
        <button type="button" className="scroll-row-arrow" data-side="start" aria-label={prevLabel} disabled={ends.start} onClick={() => by(-1)}>
          <CaretLeft size={16} weight="bold" aria-hidden />
        </button>
      )}
      <div ref={ref} className={`scroll-row-track${className ? ` ${className}` : ''}`} style={{ gap }} {...rest}>{children}</div>
      {mouse && !(ends.start && ends.end) && (
        <button type="button" className="scroll-row-arrow" data-side="end" aria-label={nextLabel} disabled={ends.end} onClick={() => by(1)}>
          <CaretRight size={16} weight="bold" aria-hidden />
        </button>
      )}
    </div>
  )
}
