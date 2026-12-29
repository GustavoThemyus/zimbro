import { useEffect, useRef } from 'react'

const TARGET = 'button, a, [role="button"], [role="radio"], [role="tab"]'
/** Icon-only: no text of its own, so the label only reaches screen readers (aria-label) or the native title. */
function labelOf(el: HTMLElement) {
  if ((el.textContent ?? '').trim()) return null
  return el.getAttribute('aria-label') || el.getAttribute('title') || el.dataset.tip || null
}

/**
 * One tooltip for the whole app: hovering (mouse) or keyboard-focusing a button that shows only an icon shows its name above it.
 * Works off aria-label, so every icon button that is labelled for screen readers gets it, with no wrapper per button.
 */
export function TooltipHost() {
  const tip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = tip.current!
    let timer = 0
    let current: HTMLElement | null = null
    const hide = () => {
      window.clearTimeout(timer); el.removeAttribute('data-on')
      // give the native tooltip back
      if (current?.dataset.ztipTitle) { current.setAttribute('title', current.dataset.ztipTitle); delete current.dataset.ztipTitle }
      current = null
    }
    const show = (target: HTMLElement, delay: number) => {
      const text = labelOf(target)
      if (!text) return
      hide()
      current = target
      // the native title would show a second label on top of ours
      const title = target.getAttribute('title')
      if (title) { target.dataset.ztipTitle = title; target.removeAttribute('title') }
      timer = window.setTimeout(() => {
        if (current !== target || !target.isConnected) return
        el.textContent = text
        const r = target.getBoundingClientRect()
        const w = el.offsetWidth, h = el.offsetHeight
        const left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2))
        const top = r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8
        el.style.left = `${left}px`; el.style.top = `${top}px`
        el.setAttribute('data-on', '')
      }, delay)
    }
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const t = (e.target as HTMLElement).closest?.(TARGET) as HTMLElement | null
      if (t === current) return
      if (!t) return hide()
      show(t, 350)
    }
    const focus = (e: FocusEvent) => {
      const t = (e.target as HTMLElement).closest?.(TARGET) as HTMLElement | null
      if (t && t.matches(':focus-visible')) show(t, 0)
    }
    document.addEventListener('pointerover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('keydown', hide, true)
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointerover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('keydown', hide, true)
      window.removeEventListener('scroll', hide, true)
      hide()
    }
  }, [])
  return <div ref={tip} className="ztip" role="presentation" aria-hidden />
}
