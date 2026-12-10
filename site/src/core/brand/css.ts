import { type BrandColours, cleanHex, deriveColours } from './colour'
import {
  BUTTONS,
  CORNERS,
  DIVIDERS,
  fontStack,
  HEADING_CASES,
  isFontKey,
  isLibraryFont,
  PHOTO_STYLES,
  type TexturePattern,
  TEXTURES,
} from './library'
import { googleFontFaces } from './googleFonts'
import { textureImage } from './textures'

// Turns a brand from the admin into CSS variables (`--brand-*`), written into the page as it
// renders, so a change in the admin shows on the next page view with no deploy. Only checked values
// reach the CSS: hex colours, library font keys and the fixed options below; anything else falls
// back to the default. Plain module.

/** A brand as the admin stores it (Site settings → Brand, or a preview's brand group). */
export type Brand = {
  colours?: BrandColours | null
  fonts?: {
    heading?: string | null
    body?: string | null
    headingWeight?: number | string | null
    headingCase?: string | null
  } | null
  shape?: { corners?: string | null; buttons?: string | null; dividers?: string | null } | null
  texture?: { pattern?: string | null; strength?: number | null } | null
  photos?: string | null
}

const oneOf = <T extends readonly string[]>(options: T, value: unknown, fallback: T[number]) =>
  (options as readonly unknown[]).includes(value) ? (value as T[number]) : fallback

const RADIUS = { sharp: '0px', soft: '6px', round: '16px' } as const

/** A hex colour with an alpha, as CSS. */
const alpha = (hex: string, percent: number) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r} ${g} ${b} / ${percent}%)`
}

/** The brand's settings, checked, with the defaults filled in (null: no brand saved yet). */
export function resolveBrand(brand: Brand | null | undefined) {
  const colours = deriveColours(brand?.colours)
  if (!colours) return null
  const weight = Number(brand?.fonts?.headingWeight)
  return {
    colours,
    heading: isFontKey(brand?.fonts?.heading) ? brand.fonts.heading : null,
    body: isFontKey(brand?.fonts?.body) ? brand.fonts.body : null,
    headingWeight: Number.isInteger(weight) && weight >= 100 && weight <= 900 ? weight : 700,
    headingCase: oneOf(HEADING_CASES, brand?.fonts?.headingCase, 'normal'),
    corners: oneOf(CORNERS, brand?.shape?.corners, 'soft'),
    buttons: oneOf(BUTTONS, brand?.shape?.buttons, 'solid'),
    dividers: oneOf(DIVIDERS, brand?.shape?.dividers, 'straight'),
    texture: oneOf(TEXTURES, brand?.texture?.pattern, 'none') as TexturePattern,
    textureStrength: Number(brand?.texture?.strength) || 0,
    photos: oneOf(PHOTO_STYLES, brand?.photos, 'natural'),
  }
}

export type ResolvedBrand = NonNullable<ReturnType<typeof resolveBrand>>

/** The variables, by name. */
export function brandVariables(brand: Brand | null | undefined): Record<string, string> | null {
  const b = resolveBrand(brand)
  if (!b) return null
  const c = b.colours
  const radius = RADIUS[b.corners]
  const pill = b.buttons === 'pill'
  const outline = b.buttons === 'outline'

  return {
    '--brand-background': c.background,
    '--brand-foreground': c.foreground,
    '--brand-primary': c.primary,
    '--brand-primary-foreground': c.primaryForeground,
    '--brand-primary-text': c.primaryText,
    '--brand-accent': c.accent,
    '--brand-accent-foreground': c.accentForeground,
    '--brand-accent-text': c.accentText,
    '--brand-secondary': c.secondary,
    '--brand-dark': c.dark,
    '--brand-dark-foreground': c.darkForeground,
    '--brand-primary-on-dark': c.primaryOnDark,
    '--brand-muted': c.muted,
    '--brand-muted-on-dark': c.mutedOnDark,
    '--brand-border': c.border,
    '--brand-border-on-dark': c.borderOnDark,
    '--brand-hero-shade': `linear-gradient(90deg, ${alpha(c.dark, 92)} 0%, ${alpha(c.dark, 72)} 45%, ${alpha(c.dark, 10)} 100%)`,
    '--brand-hero-shade-mobile': `linear-gradient(90deg, ${alpha(c.dark, 92)}, ${alpha(c.dark, 60)})`,
    '--brand-radius': radius,
    '--brand-radius-sm': b.corners === 'sharp' ? '0px' : `calc(${radius} / 2)`,
    '--brand-button-radius': pill ? '999px' : radius,
    '--brand-button-background': outline ? 'transparent' : c.primary,
    '--brand-button-foreground': outline ? c.primaryText : c.primaryForeground,
    '--brand-button-border': outline ? c.primaryText : c.primary,
    '--brand-divider': {
      straight: 'none',
      angled: 'polygon(0 0, 100% 0, 100% calc(100% - 3vw), 0 100%)',
      curved: 'ellipse(120% 100% at 50% 0)',
    }[b.dividers],
    '--brand-font-display': b.heading ? fontStack(b.heading) : 'var(--font-display, sans-serif)',
    '--brand-font-body': b.body ? fontStack(b.body) : 'var(--font-sans, sans-serif)',
    '--brand-heading-weight': String(b.headingWeight),
    '--brand-heading-case': b.headingCase === 'uppercase' ? 'uppercase' : 'none',
    '--brand-texture': textureImage(b.texture, c.accent, b.textureStrength),
    '--brand-photo-filter': b.photos === 'duotone' ? 'grayscale(1) contrast(1.05)' : 'none',
    '--brand-photo-tint': b.photos === 'duotone' ? alpha(c.primary, 45) : 'transparent',
    '--brand-photo-shade': b.photos === 'overlay' ? alpha(c.dark, 35) : 'transparent',
  }
}

/** The brand as a CSS rule for `selector` (empty when no brand is saved). */
export function brandCss(brand: Brand | null | undefined, selector = ':root') {
  const vars = brandVariables(brand)
  if (!vars) return ''
  // The selector is the caller's own constant; values are built above from checked input only
  const body = Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
  // A Google font's faces, served from this site (./googleFonts.ts); library fonts need none
  const faces = [...new Set([brand?.fonts?.heading, brand?.fonts?.body])]
    .filter((key) => !isLibraryFont(key))
    .map(googleFontFaces)
    .join('')
  return `${faces}${selector}{${body}}`
}

/** Whether a brand has the three colours it needs to be drawn. */
export const hasBrand = (brand: Brand | null | undefined) =>
  !!(cleanHex(brand?.colours?.primary) && cleanHex(brand?.colours?.dark) && cleanHex(brand?.colours?.light))
