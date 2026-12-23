/** One short burst of falling pieces over the page. Skipped when the user asks for less motion. */
export function burst(kind: 'confetti' | 'laurels') {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const layer = document.createElement('div')
  layer.className = 'fx-layer'
  layer.setAttribute('aria-hidden', 'true')
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ee6018'
  const colours = kind === 'laurels' ? ['#8fae5a', '#6f8f3f', '#b4c97a', '#d9ae3f'] : [accent, '#d9ae3f', '#ede8e3', '#4a9be0', '#7fc46b']
  const n = kind === 'laurels' ? 36 : 60
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span')
    p.className = kind === 'laurels' ? 'fx-leaf' : 'fx-bit'
    const x = Math.random() * 100
    p.style.left = `${x}vw`
    p.style.background = colours[i % colours.length]
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 30}vw`)
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`)
    p.style.animationDelay = `${Math.random() * 300}ms`
    p.style.animationDuration = `${1400 + Math.random() * 900}ms`
    layer.appendChild(p)
  }
  document.body.appendChild(layer)
  window.setTimeout(() => layer.remove(), 2800)
}
