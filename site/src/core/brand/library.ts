// The brand's choices, shared by the fields, the CSS writer, the admin and the template format
// (shad.agency docs/template-format.md → brand.json). Plain data: the browser reads it too.

import { googleFont, googleFontStack } from './googleFonts'

/** The self-hosted font library (./fonts, every family under the SIL Open Font License 1.1). */
export const FONTS = {
  'barlow-condensed': { label: 'Barlow Condensed', kind: 'sans', weights: [400, 500, 600, 700, 800] },
  barlow: { label: 'Barlow', kind: 'sans', weights: [400, 500, 600, 700] },
  poppins: { label: 'Poppins', kind: 'sans', weights: [400, 500, 600, 700, 800] },
  inter: { label: 'Inter', kind: 'sans', weights: 'variable' },
  merriweather: { label: 'Merriweather', kind: 'serif', weights: 'variable' },
  'source-sans-3': { label: 'Source Sans 3', kind: 'sans', weights: 'variable' },
  'plus-jakarta-sans': { label: 'Plus Jakarta Sans', kind: 'sans', weights: 'variable' },
  fraunces: { label: 'Fraunces', kind: 'serif', weights: 'variable' },
  'archivo-black': { label: 'Archivo Black', kind: 'sans', weights: [400] },
  archivo: { label: 'Archivo', kind: 'sans', weights: 'variable' },
  'dm-serif-display': { label: 'DM Serif Display', kind: 'serif', weights: [400] },
  'dm-sans': { label: 'DM Sans', kind: 'sans', weights: 'variable' },
  'space-grotesk': { label: 'Space Grotesk', kind: 'sans', weights: 'variable' },
} as const satisfies Record<
  string,
  { label: string; kind: 'sans' | 'serif'; weights: readonly number[] | 'variable' }
>

export type FontKey = keyof typeof FONTS
export const FONT_KEYS = Object.keys(FONTS) as FontKey[]
/** One of the 13 self-hosted library fonts (./fonts). */
export const isLibraryFont = (value: unknown): value is FontKey =>
  typeof value === 'string' && Object.hasOwn(FONTS, value)
/** A font a brand can use: the library's, or any Google font (./googleFonts.ts). */
export const isFontKey = (value: unknown): value is string => isLibraryFont(value) || !!googleFont(value)

/** The CSS variable next/font sets for a library font (./fonts.ts). */
export const fontVariable = (key: FontKey) => `--font-brand-${key}`

/** A font's family in CSS, then a fallback of its kind (a library face, or a Google family). */
export const fontStack = (key: string) => {
  if (isLibraryFont(key)) return `var(${fontVariable(key)}), ${FONTS[key].kind === 'serif' ? 'Georgia, serif' : 'system-ui, sans-serif'}`
  const font = googleFont(key)
  return font ? googleFontStack(font) : 'system-ui, sans-serif'
}

/** A font's name for people: the library's label, or the Google family. */
export const fontLabel = (key: string) => (isLibraryFont(key) ? FONTS[key].label : (googleFont(key)?.family ?? key))

/** The 8 tested pairings: a starting point that fills in both fonts at once. */
export const PAIRINGS = [
  { key: 'sturdy', label: 'Sturdy', heading: 'barlow-condensed', body: 'barlow', weight: 700, case: 'uppercase', suits: 'builders, roofers, trades' },
  { key: 'friendly', label: 'Friendly', heading: 'poppins', body: 'inter', weight: 600, case: 'normal', suits: 'cleaners, home services' },
  { key: 'professional', label: 'Professional', heading: 'merriweather', body: 'source-sans-3', weight: 700, case: 'normal', suits: 'accountants, law, offices' },
  { key: 'modern', label: 'Modern', heading: 'plus-jakarta-sans', body: 'inter', weight: 700, case: 'normal', suits: 'modern service firms' },
  { key: 'editorial', label: 'Editorial', heading: 'fraunces', body: 'inter', weight: 600, case: 'normal', suits: 'premium and boutique services' },
  { key: 'punchy', label: 'Punchy', heading: 'archivo-black', body: 'archivo', weight: 400, case: 'uppercase', suits: 'food vans, bold brands' },
  { key: 'crafted', label: 'Crafted', heading: 'dm-serif-display', body: 'dm-sans', weight: 400, case: 'normal', suits: 'carpentry, restoration, craft' },
  { key: 'technical', label: 'Technical', heading: 'space-grotesk', body: 'inter', weight: 700, case: 'normal', suits: 'tech-leaning services' },
] as const satisfies readonly {
  key: string
  label: string
  heading: FontKey
  body: FontKey
  weight: number
  case: 'normal' | 'uppercase'
  suits: string
}[]

export type PairingKey = (typeof PAIRINGS)[number]['key']

export const HEADING_WEIGHTS = [400, 500, 600, 700, 800, 900] as const
export const HEADING_CASES = ['normal', 'uppercase'] as const
export const CORNERS = ['sharp', 'soft', 'round'] as const
export const BUTTONS = ['solid', 'outline', 'pill'] as const
export const DIVIDERS = ['straight', 'angled', 'curved'] as const
export const TEXTURES = [
  'none',
  'dots',
  'grid',
  'diagonal-lines',
  'waves',
  'chevrons',
  'topo-lines',
  'brick',
] as const
export const PHOTO_STYLES = ['natural', 'duotone', 'overlay'] as const
export const PAGE_BACKGROUNDS = ['light', 'dark'] as const

/** The texture's strength (its opacity): 0 to 0.2. */
export const TEXTURE_MAX = 0.2

export type TexturePattern = (typeof TEXTURES)[number]

/** Words for each option in the admin. */
export const LABELS = {
  corners: { sharp: 'Sharp', soft: 'Soft', round: 'Round' },
  buttons: { solid: 'Solid', outline: 'Outline', pill: 'Pill' },
  dividers: { straight: 'Straight', angled: 'Angled', curved: 'Curved' },
  texture: {
    none: 'None',
    dots: 'Dots',
    grid: 'Grid',
    'diagonal-lines': 'Diagonal lines',
    waves: 'Waves',
    chevrons: 'Chevrons',
    'topo-lines': 'Topo lines',
    brick: 'Brick',
  },
  photos: { natural: 'Natural', duotone: 'Duotone', overlay: 'Dark overlay' },
  pageBackground: { light: 'Light', dark: 'Dark' },
  headingCase: { normal: 'Normal', uppercase: 'Capitals' },
} as const

export const optionsOf = <K extends keyof typeof LABELS>(key: K) =>
  Object.entries(LABELS[key]).map(([value, label]) => ({ label: label as string, value }))
