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
          // Inter for everything; the italic serif (Liberation Serif Italic, OFL) only for key numbers and the home greeting (see docs/DESIGN-factory.md + decisions)
          body: { value: "'Inter Variable', Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
          // no separate mono face any more: Inter with tabular figures does the "instrument" job
          mono: { value: "'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif" },
          // capital page titles only: Barlow Semi Condensed (OFL), the narrow "scoreboard" capitals
          caps: { value: "'Barlow Semi Condensed', 'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif" },
          // money values only (balances, totals, amounts): Instrument Sans (OFL), wide and round like a bank statement
          money: { value: "'Instrument Sans Variable', 'Inter Variable', Inter, ui-sans-serif, system-ui, sans-serif" },
          display: { value: "'Zimbro Serif', 'Times New Roman', Georgia, serif" },
        },
        // one type scale for the whole app: 12 · 13 · 15 · 17 · 22 · 28 · 36 · 44
        fontSizes: {
          '2xs': { value: '12px' }, xs: { value: '13px' }, sm: { value: '15px' }, md: { value: '15px' }, lg: { value: '17px' },
          xl: { value: '22px' }, '2xl': { value: '28px' }, '3xl': { value: '36px' }, '4xl': { value: '44px' },
        },
        radii: {
          control: { value: '10px' },
          chip: { value: '6px' },
          card: { value: '16px' },
          panel: { value: '20px' },
          pill: { value: '9999px' },
        },
      },
      semanticTokens: {
        colors: {
          // surfaces (Factory: canvas / carbon lift / bone card)
          'surface.void': { value: { _light: '{colors.gray.1}', _dark: '#101010' } },
          'surface.card': { value: { _light: 'rgba(255,255,255,0.86)', _dark: 'rgba(29,26,24,0.6)' } },
          'surface.panel': { value: { _light: '{colors.gray.2}', _dark: '{colors.gray.3}' } },
          'surface.floating': { value: { _light: '#ffffff', _dark: '{colors.gray.3}' } },
          // the single "light card on dark ground" per screen; inverts in light mode
          // one colour per module (data voice only; the accent stays for buttons and borders)
          'mod.finance': { value: { _light: '#5c6b00', _dark: '#f2fd9e' } },
          'mod.routine': { value: { _light: '#2f67a8', _dark: '#7fb0e8' } },
          'mod.training': { value: { _light: '#9a6b12', _dark: '#d4a24c' } },
          hairline: { value: { _light: '{colors.gray.4}', _dark: '{colors.gray.4}' } },
          hairlineStrong: { value: { _light: '{colors.gray.6}', _dark: '{colors.gray.6}' } },
          muted: { value: { _light: '{colors.gray.10}', _dark: '#8a8380' } },
          faint: { value: { _light: '{colors.gray.9}', _dark: '{colors.gray.8}' } },
          // user-chosen accent (set on <html data-accent>): primary buttons, lit edges, focus
          accent: { value: 'var(--accent)' },
          // state colours are independent of the chosen accent
          positive: { value: { _light: '#5c6b00', _dark: '#f2fd9e' } }, // lime; the check balls and Finance's total balance card keep the green (--check, .fin-total)
          negative: { value: { _light: '#c0392b', _dark: '#f06a6a' } },
          warning: { value: { _light: '#9a6b12', _dark: '#d4a24c' } },
        },
      },
    },
  },
})
