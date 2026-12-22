import neutral from '@park-ui/panda-preset/colors/neutral'
import { defineSemanticTokens, defineTokens } from '@pandacss/dev'
import type { ColorPalette } from '@park-ui/panda-preset'

/**
 * "Factory" gray scale (docs/DESIGN-factory.md) on Radix-style 12 steps.
 * dark  = the guide itself (#101010 canvas ... #eeeeee bone)
 * light = a derived warm paper; the guide is dark-only
 */
const steps = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const
const dark = ['#101010', '#151312', '#1d1a18', '#242120', '#2d2a28', '#3d3a39', '#4d4947', '#655f5d', '#8a8380', '#9c9693', '#b8b3b0', '#eeeeee']
const light = ['#f6f4f2', '#fbfaf9', '#efecea', '#e7e3e0', '#dedad7', '#d1ccc8', '#bbb5b0', '#a09993', '#7d7772', '#6f6966', '#55504c', '#101010']

const alphaKeys = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'a10', 'a11', 'a12'] as const
const n = neutral.tokens as unknown as { light: Record<string, { value: string }>; dark: Record<string, { value: string }> }

const mode = (values: string[], alphas: Record<string, { value: string }>) => ({
  ...Object.fromEntries(steps.map((s, i) => [s, { value: values[i] }])),
  ...Object.fromEntries(alphaKeys.map((k) => [k, { value: alphas[k].value }])),
})

const tokens = defineTokens.colors({ light: mode(light, n.light), dark: mode(dark, n.dark) })

const semanticTokens = defineSemanticTokens.colors({
  ...Object.fromEntries(
    [...steps, ...alphaKeys].map((k) => [k, { value: { _light: `{colors.gray.light.${k}}`, _dark: `{colors.gray.dark.${k}}` } }]),
  ),
  default: { value: { _light: '{colors.gray.light.12}', _dark: '{colors.gray.dark.12}' } },
  emphasized: { value: { _light: '{colors.gray.light.11}', _dark: '{colors.gray.dark.11}' } },
  fg: { value: { _light: '{colors.gray.light.11}', _dark: '{colors.gray.dark.12}' } },
  text: { value: { _light: '{colors.gray.light.12}', _dark: '{colors.gray.dark.12}' } },
})

export const factoryGray = { name: 'factory', tokens, semanticTokens } as ColorPalette
