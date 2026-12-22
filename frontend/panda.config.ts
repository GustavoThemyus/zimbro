import { defineConfig } from '@pandacss/dev'
import { createPreset } from '@park-ui/panda-preset'
import neutral from '@park-ui/panda-preset/colors/neutral'
import { factoryGray } from './src/theme/factory-gray'

export default defineConfig({
  preflight: true,
  presets: [
    '@pandacss/preset-base',
    createPreset({ accentColor: neutral, grayColor: factoryGray, radius: 'sm' }),
  ],
  include: ['./src/**/*.{ts,tsx}'],
  exclude: [],
  jsxFramework: 'react',
  outdir: 'styled-system',
  theme: {
    extend: {
      tokens: {
        fonts: {
          // Geist for everything; Playfair only for key numbers and the home greeting (see docs/DESIGN-factory.md + decisions)
          body: { value: "'Geist Variable', Geist, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
          mono: { value: "'Geist Mono Variable', 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
          display: { value: "'Playfair Display', Georgia, 'Times New Roman', serif" },
        },
        radii: {
          control: { value: '16px' },
          chip: { value: '12px' },
          card: { value: '24px' },
          panel: { value: '28px' },
          pill: { value: '9999px' },
        },
      },
      semanticTokens: {
        colors: {
          // surfaces (Factory: canvas / carbon lift / bone card)
          'surface.void': { value: { _light: '{colors.gray.1}', _dark: '#101010' } },
          'surface.card': { value: { _light: '#ffffff', _dark: 'rgba(29,26,24,0.5)' } },
          'surface.panel': { value: { _light: '{colors.gray.2}', _dark: '{colors.gray.3}' } },
          'surface.floating': { value: { _light: '#ffffff', _dark: '{colors.gray.3}' } },
          // the single "light card on dark ground" per screen; inverts in light mode
          'surface.highlight': { value: { _light: '#101010', _dark: '#eeeeee' } },
          'fg.highlight': { value: { _light: '#eeeeee', _dark: '#101010' } },
          'fg.highlightMuted': { value: { _light: '#8a8380', _dark: '#655f5d' } },
          hairline: { value: { _light: '{colors.gray.4}', _dark: '{colors.gray.4}' } },
          hairlineStrong: { value: { _light: '{colors.gray.6}', _dark: '{colors.gray.6}' } },
          muted: { value: { _light: '{colors.gray.10}', _dark: '#8a8380' } },
          faint: { value: { _light: '{colors.gray.9}', _dark: '{colors.gray.8}' } },
          // user-chosen accent (set on <html data-accent>); data/status voice only, never a button fill
          accent: { value: 'var(--accent)' },
          // state colours are independent of the chosen accent
          positive: { value: { _light: '#3b6e32', _dark: '#a0ca92' } },
          negative: { value: { _light: '#c2410c', _dark: '#ee6018' } },
          warning: { value: { _light: '#9a6b12', _dark: '#d4a24c' } },
        },
      },
    },
  },
})
