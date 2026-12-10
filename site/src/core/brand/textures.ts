import { cleanHex } from './colour'
import { TEXTURE_MAX, type TexturePattern } from './library'

// The 8 textures: small SVG tiles drawn in one colour (the brand's Accent) at a low opacity, used as
// a CSS background image. `{c}` in a tile is replaced by the colour. Plain module.

const tiles: Record<Exclude<TexturePattern, 'none'>, { size: [number, number]; svg: string }> = {
  dots: { size: [20, 20], svg: "<circle cx='3' cy='3' r='1.6' fill='{c}'/>" },
  grid: { size: [28, 28], svg: "<path d='M28 .5H0M.5 0v28' stroke='{c}' stroke-width='1' fill='none'/>" },
  'diagonal-lines': {
    size: [16, 16],
    svg: "<path d='M-4 4l8-8M0 16L16 0M12 20l8-8' stroke='{c}' stroke-width='1.4' fill='none'/>",
  },
  waves: {
    size: [48, 16],
    svg: "<path d='M0 8c6-6 18-6 24 0s18 6 24 0' stroke='{c}' stroke-width='1.4' fill='none'/>",
  },
  chevrons: {
    size: [28, 14],
    svg: "<path d='M0 13 14 1l14 12' stroke='{c}' stroke-width='1.4' fill='none'/>",
  },
  'topo-lines': {
    size: [160, 160],
    svg:
      "<g stroke='{c}' stroke-width='1.1' fill='none'>" +
      "<path d='M-10 40c30-22 62 18 94-2s52-34 86-6'/>" +
      "<path d='M-10 62c34-18 58 20 96 0s50-30 84-4'/>" +
      "<path d='M-10 112c26-14 52 14 82 4s56-38 98-12'/>" +
      "<path d='M-10 136c30-12 60 16 92 4s52-30 88-10'/>" +
      "<ellipse cx='118' cy='92' rx='18' ry='9'/><ellipse cx='118' cy='92' rx='8' ry='3.5'/></g>",
  },
  brick: {
    size: [48, 24],
    svg: "<path d='M0 .5h48M0 12.5h48M24 0v12.5M.5 12.5V24M47.5 12.5V24' stroke='{c}' stroke-width='1' fill='none'/>",
  },
}

/** A texture as a CSS `url(…)` image, or `none`. The colour and strength are checked first. */
export function textureImage(
  pattern: TexturePattern | string | null | undefined,
  colour: string,
  strength: number | null | undefined,
) {
  const tile =
    pattern && Object.hasOwn(tiles, pattern) ? tiles[pattern as keyof typeof tiles] : undefined
  const hex = cleanHex(colour)
  const opacity = Math.min(TEXTURE_MAX, Math.max(0, Number(strength) || 0))
  if (!tile || !hex || opacity === 0) return 'none'
  const [w, h] = tile.size
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>` +
    `<g opacity='${opacity.toFixed(3)}'>${tile.svg.replaceAll('{c}', hex)}</g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

/** Every texture with a sample image, for the admin's swatches. */
export const textureSamples = (colour: string) =>
  (Object.keys(tiles) as (keyof typeof tiles)[]).map((pattern) => ({
    pattern,
    image: textureImage(pattern, colour, TEXTURE_MAX),
  }))
