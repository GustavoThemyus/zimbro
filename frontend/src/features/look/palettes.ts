/** One palette: the canvas and the three surfaces, for dark and light. The accent stays the person's own. */
export interface PaletteTone { canvas: string; card: string; panel: string; floating: string; text: string; muted: string }
export interface Palette { dark: PaletteTone; light: PaletteTone }

/** The app's own (no palette bought), used by the previews. */
export const BASE_PALETTE: Palette = {
  dark: { canvas: '#101010', card: 'rgba(29,26,24,.5)', panel: '#232120', floating: '#232120', text: '#eeeeee', muted: '#8a8380' },
  light: { canvas: '#f6f4f2', card: '#ffffff', panel: '#efedeb', floating: '#ffffff', text: '#161514', muted: '#6f6a66' },
}

/** Keyed by the shop code without PALETTE_ ("stone"). */
export const PALETTES: Record<string, Palette> = {
  stone: {
    dark: { canvas: '#15181c', card: 'rgba(38,43,50,.6)', panel: '#2b3139', floating: '#2b3139', text: '#e9eaec', muted: '#8b9096' },
    light: { canvas: '#e6e9ed', card: '#ffffff', panel: '#d9dee4', floating: '#ffffff', text: '#15171a', muted: '#5f656d' },
  },
  parchment: {
    dark: { canvas: '#1b160e', card: 'rgba(50,41,26,.62)', panel: '#3a301f', floating: '#3a301f', text: '#efe6d6', muted: '#a09178' },
    light: { canvas: '#efe3c9', card: '#fffaee', panel: '#e4d6b8', floating: '#fffaee', text: '#2a2218', muted: '#6e604b' },
  },
  forest: {
    dark: { canvas: '#0e1a13', card: 'rgba(30,50,38,.62)', panel: '#24392c', floating: '#24392c', text: '#e4ede6', muted: '#86998b' },
    light: { canvas: '#e2ede4', card: '#fbfdfb', panel: '#d3e3d6', floating: '#fbfdfb', text: '#152019', muted: '#566a5c' },
  },
  'deep-sea': {
    dark: { canvas: '#0a1520', card: 'rgba(22,42,62,.62)', panel: '#1d3349', floating: '#1d3349', text: '#e3ebf2', muted: '#8497a8' },
    light: { canvas: '#e0eaf4', card: '#ffffff', panel: '#d1deec', floating: '#ffffff', text: '#131c25', muted: '#55657a' },
  },
  sienna: {
    dark: { canvas: '#1c120b', card: 'rgba(56,36,22,.62)', panel: '#3d2818', floating: '#3d2818', text: '#f1e6dc', muted: '#a68e7a' },
    light: { canvas: '#f1e2d2', card: '#fffaf4', panel: '#e7d2bd', floating: '#fffaf4', text: '#2a1c12', muted: '#735e4c' },
  },
  amethyst: {
    dark: { canvas: '#170f1a', card: 'rgba(46,30,52,.62)', panel: '#33223a', floating: '#33223a', text: '#f0e6f2', muted: '#a08ca6' },
    light: { canvas: '#f8f0f8', card: '#fffaff', panel: '#f1e4f2', floating: '#fffaff', text: '#24152a', muted: '#6e5a74' },
  },
  porphyry: {
    dark: { canvas: '#1d0c12', card: 'rgba(54,22,32,.62)', panel: '#3e1c27', floating: '#3e1c27', text: '#f1e4e6', muted: '#a38a90' },
    light: { canvas: '#f2e2e3', card: '#fffafa', panel: '#e8d0d2', floating: '#fffafa', text: '#271518', muted: '#735a5e' },
  },
}
export const paletteKey = (code: string | null | undefined) => code ? code.replace(/^PALETTE_/, '').toLowerCase().replace(/_/g, '-') : null

/**
 * "Tom puro" on a palette: the same hues pushed toward black (dark) or white (light), so the ground gets deeper
 * and the surfaces follow, a step apart. Comes after the plain rules and is more specific, so it wins.
 */
function pureCss() {
  const mix = (c: string, to: string, pct: number) => `color-mix(in srgb, ${c}, ${to} ${pct}%)`
  return Object.entries(PALETTES).map(([k, p]) => {
    const d = p.dark, l = p.light
    return `html.dark[data-theme='black'][data-palette='${k}'] { --canvas: ${mix(d.canvas, '#000', 62)}; --colors-surface\\.void: ${mix(d.canvas, '#000', 62)}; `
      + `--colors-surface\\.card: ${mix(d.card, '#000', 40)}; --colors-surface\\.panel: ${mix(d.panel, '#000', 42)}; --colors-surface\\.floating: ${mix(d.floating, '#000', 38)}; }\n`
      + `html.light[data-theme='white'][data-palette='${k}'] { --canvas: ${mix(l.canvas, '#fff', 62)}; --colors-surface\\.void: ${mix(l.canvas, '#fff', 62)}; `
      + `--colors-surface\\.card: ${mix(l.card, '#fff', 50)}; --colors-surface\\.panel: ${mix(l.panel, '#fff', 45)}; --colors-surface\\.floating: ${mix(l.floating, '#fff', 50)}; }`
  }).join('\n')
}

/** Writes the palettes as CSS once: html.dark[data-palette=x] { canvas and Panda surface tokens }. */
export function installPaletteStyles() {
  if (document.getElementById('zimbro-palettes')) return
  const css = Object.entries(PALETTES).map(([k, p]) => (['dark', 'light'] as const).map((m) => {
    const v = p[m]
    return `html.${m}[data-palette='${k}'] { --canvas: ${v.canvas}; --colors-surface\\.void: ${v.canvas}; --colors-surface\\.card: ${v.card}; `
      + `--colors-surface\\.panel: ${v.panel}; --colors-surface\\.floating: ${v.floating}; }`
  }).join('\n')).join('\n') + '\n' + pureCss()
  const el = document.createElement('style')
  el.id = 'zimbro-palettes'
  el.textContent = css
  document.head.appendChild(el)
}
