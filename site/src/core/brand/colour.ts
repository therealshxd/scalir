// Colour sums for the brand: every colour a site draws with is worked out from the four the admin
// holds (Primary, Accent, Dark, Light), and the pairs text sits on are checked against WCAG AA.
// Mixes are in OKLab, so a tint of a colour keeps its hue the way the eye sees it. Plain module.

export type Rgb = [number, number, number]

const HEX = /^#[0-9a-f]{6}$/i

/** A 6-digit hex colour, lowercased; anything else is null (so nothing else ever reaches CSS). */
export const cleanHex = (value: unknown): string | null =>
  typeof value === 'string' && HEX.test(value.trim()) ? value.trim().toLowerCase() : null

export const hexToRgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

export const rgbToHex = (rgb: Rgb) =>
  `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`

const toLinear = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const fromLinear = (c: number) =>
  255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055)

/** WCAG relative luminance. */
export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** Normal text needs 4.5 to 1 (WCAG 2.2 AA). */
export const AA = 4.5

type Lab = [number, number, number]

const toOklab = (hex: string): Lab => {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const fromOklab = ([L, a, b]: Lab) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return rgbToHex([
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ])
}

/** `from` moved `amount` (0 to 1) of the way towards `to`, in OKLab. */
export const mix = (from: string, to: string, amount: number) => {
  const a = toOklab(from)
  const b = toOklab(to)
  return fromOklab(a.map((v, i) => v + (b[i]! - v) * amount) as Lab)
}

/** Whichever of two colours reads better on a background. */
export const readableOn = (background: string, light: string, dark: string) =>
  contrast(background, light) >= contrast(background, dark) ? light : dark

/**
 * A colour as text on its backgrounds: the colour itself when it passes AA on every one, otherwise
 * moved towards `towards` (the page's text colour) just far enough to pass on all of them. Links,
 * eyebrows and outline buttons use it, so a light brand colour such as yellow still makes readable
 * links, on the page and on a tinted section alike.
 */
export const textTone = (colour: string, backgrounds: string | string[], towards: string) => {
  const on = Array.isArray(backgrounds) ? backgrounds : [backgrounds]
  for (let step = 0; step <= 20; step++) {
    const candidate = mix(colour, towards, step / 20)
    if (on.every((b) => contrast(candidate, b) >= AA)) return candidate
  }
  return towards
}

/**
 * Secondary text: the text colour moved up to 30% towards the background, but no further than
 * still passes AA on every background it sits on. With a strong palette it is a clear grey; with a
 * softer one it stays closer to the text colour instead of failing.
 */
const softened = (text: string, backgrounds: string[]) => {
  for (let step = 6; step > 0; step--) {
    const candidate = mix(text, backgrounds[0]!, step * 0.05)
    if (backgrounds.every((b) => contrast(candidate, b) >= AA)) return candidate
  }
  return text
}

export type BrandColours = {
  primary?: string | null
  accent?: string | null
  dark?: string | null
  light?: string | null
  pageBackground?: 'light' | 'dark' | null
}

/** Every colour the site draws with, worked out from the four. Null until the three required are valid. */
export function deriveColours(colours: BrandColours | null | undefined) {
  const primary = cleanHex(colours?.primary)
  const dark = cleanHex(colours?.dark)
  const light = cleanHex(colours?.light)
  if (!primary || !dark || !light) return null
  const accent = cleanHex(colours?.accent) ?? primary
  const darkPage = colours?.pageBackground === 'dark'
  const background = darkPage ? dark : light
  const foreground = darkPage ? light : dark

  // The tinted section: coloured text sits on it as well as on the page, so it is checked on both
  const secondary = mix(background, primary, 0.06)
  return {
    background,
    foreground,
    primary,
    primaryForeground: readableOn(primary, light, dark),
    primaryText: textTone(primary, [background, secondary], foreground),
    accent,
    accentForeground: readableOn(accent, light, dark),
    accentText: textTone(accent, [background, secondary], foreground),
    /** The tinted section */
    secondary,
    dark,
    darkForeground: light,
    /** Links and accents on a dark section */
    primaryOnDark: textTone(primary, dark, light),
    muted: softened(foreground, [background, secondary]),
    mutedOnDark: softened(light, [dark]),
    border: mix(foreground, background, 0.86),
    borderOnDark: mix(light, dark, 0.8),
  }
}

export type DerivedColours = NonNullable<ReturnType<typeof deriveColours>>

/**
 * The text and background pairs that fail WCAG AA, in words for the admin (none: the palette is
 * fine). Checked when a brand is saved.
 */
export function contrastProblems(colours: BrandColours | null | undefined): string[] {
  const c = deriveColours(colours)
  if (!c) return []
  // Rounded down, so a pair that just misses never reads as passing ("4.4 to 1", not "4.5")
  const ratio = (a: string, b: string) => Math.floor(contrast(a, b) * 10) / 10
  const pairs: [string, string, string][] = [
    ['Text on the page background (Dark and Light)', c.foreground, c.background],
    ['Button text on Primary', c.primaryForeground, c.primary],
    ['Text on Accent', c.accentForeground, c.accent],
    ['Secondary text on the page background', c.muted, c.background],
    ['Secondary text on a tinted section', c.muted, c.secondary],
  ]
  return pairs
    .filter(([, text, background]) => contrast(text, background) < AA)
    .map(
      ([name, text, background]) =>
        `${name} is ${ratio(text, background)} to 1; it needs ${AA} to 1 to be easy to read.`,
    )
}
