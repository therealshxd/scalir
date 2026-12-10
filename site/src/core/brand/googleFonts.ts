import catalogue from './google-fonts.json'

// Every Google font a brand can pick, beyond the 13 self-hosted in ./fonts (Shad, 27 November
// 2026). The list (./google-fonts.json, latin families by popularity, from Google's metadata) is
// stored here, so the admin never asks Google for it. A chosen family's files are fetched once by
// this server (/next/fonts, src/app/(frontend)/next/fonts) and served from the site's own
// address, so visitors never contact Google. Plain module: the admin reads it too.

type Row = [key: string, family: string, kind: string, weights: string | number[]]

export type GoogleFont = { key: string; family: string; kind: 'sans' | 'serif' | 'display' | 'hand' | 'mono'; weights: number[]; variable: [number, number] | null }

const rows = (catalogue as unknown as { families: Row[] }).families

export const GOOGLE_FONTS: ReadonlyMap<string, GoogleFont> = new Map(
  rows.map(([key, family, kind, weights]) => {
    const variable = typeof weights === 'string' ? (weights.split('..').map(Number) as [number, number]) : null
    return [
      key,
      {
        key,
        family,
        kind: kind as GoogleFont['kind'],
        weights: variable ? [400, 500, 600, 700, 800].filter((w) => w >= variable[0] && w <= variable[1]) : (weights as number[]),
        variable,
      },
    ]
  }),
)

export const googleFont = (key: unknown) => (typeof key === 'string' ? GOOGLE_FONTS.get(key) : undefined)

/** Where this server serves a Google font's file: one variable file, or one file per weight. */
export const googleFontFile = (font: GoogleFont, weight?: number) =>
  `/next/fonts/${font.key}/${font.variable ? 'var' : weight}.woff2`

/** The @font-face rules for a Google font, pointing at this server. */
export function googleFontFaces(key: unknown) {
  const font = googleFont(key)
  if (!font) return ''
  // The family name in CSS: letters, digits, spaces and hyphens only (it comes from the catalogue)
  const family = font.family.replace(/[^\w -]/g, '')
  const face = (weight: string, src: string) =>
    `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${src}) format('woff2')}`
  if (font.variable) return face(`${font.variable[0]} ${font.variable[1]}`, googleFontFile(font))
  return font.weights.map((w) => face(String(w), googleFontFile(font, w))).join('')
}

/** A family's name for CSS, with a fallback of its kind. */
export const googleFontStack = (font: GoogleFont) =>
  `'${font.family.replace(/[^\w -]/g, '')}', ${font.kind === 'serif' ? 'Georgia, serif' : font.kind === 'mono' ? 'monospace' : 'system-ui, sans-serif'}`
