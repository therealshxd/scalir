// Draws the sketch each post section shows in the admin's "Add section" picker
// (src/core/post-sections/blocks.ts), as SVG files in public/sections/post*.svg. Diagrams of each
// section's layout, not screenshots, so they stay right when the words change. In Shad Digital's
// colours on every site: the admin is Shad Digital's. Run it after changing a sketch, from the
// boilerplates repo: `node core/scripts/post-section-sketches.mjs`, then sync.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
// Run from the core (core/scripts) or from a site (scripts): public/ is beside scripts/ either way
const out = join(here, '../public/sections')

const W = 480
const H = 320
const PAPER = '#F5F3F8'
const WHITE = '#FFFFFF'
const INK = '#0A0A0F'
const NIGHT = '#21133A'
const ROYAL = '#5636D6'
const VIOLET = '#7959EC'
const IRIS = '#A797FF'
const LINE = '#DAD5E6'
const GREY = '#A9A4BA'
const DIM = '#4A3F68'
// The callout box's colours, as a site might set them
const AMBER = '#E8A23A'

const rect = (x, y, w, h, fill, rx = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${rx ? ` rx="${rx}"` : ''}${extra}/>`
const bg = (fill = PAPER) => rect(0, 0, W, H, fill)
const head = (x, y, w, fill = INK, h = 12) => rect(x, y, w, h, fill, 3)
const text = (x, y, w, lines = 2, fill = GREY) =>
  Array.from({ length: lines }, (_, i) =>
    rect(x, y + i * 11, i === lines - 1 && lines > 1 ? Math.round(w * 0.7) : w, 5, fill, 2.5),
  ).join('')
const eyebrow = (x, y, fill = ROYAL, w = 44) => rect(x, y, w, 5, fill, 2.5)
const button = (x, y, w = 70, fill = ROYAL) => rect(x, y, w, 20, fill, 3)
const card = (x, y, w, h, fill = WHITE, stroke = LINE) =>
  rect(x, y, w, h, fill, 6, ` stroke="${stroke}" stroke-width="1.5"`)
const circle = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`
const line = (x1, y1, x2, y2, stroke = LINE, width = 1.5) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}"/>`
const path = (d, stroke, width = 2.5, fill = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const photo = (x, y, w, h, fill = IRIS) =>
  rect(x, y, w, h, fill, 6) +
  circle(x + w * 0.72, y + h * 0.3, Math.min(w, h) * 0.1, WHITE) +
  `<path d="M${x + 6} ${y + h - 6} L${x + w * 0.38} ${y + h * 0.45} L${x + w * 0.62} ${y + h - 6} Z" fill="${WHITE}" opacity="0.55"/>`
const tick = (cx, cy, fill = ROYAL) =>
  circle(cx, cy, 8, fill) + path(`M${cx - 3.5} ${cy} l2.5 2.5 l4.5 -5`, WHITE, 2)
const cross = (cx, cy, fill = DIM) =>
  circle(cx, cy, 8, fill) + path(`M${cx - 3} ${cy - 3} l6 6 M${cx + 3} ${cy - 3} l-6 6`, WHITE, 2)
const cols = (count, gap = 14, x0 = 40, total = W - 80) => {
  const w = (total - gap * (count - 1)) / count
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round(x0 + i * (w + gap)),
    w: Math.round(w),
  }))
}
/** A few lines of the article above and below, faint, so the section reads as part of a post */
const context = (top = true, bottom = true) =>
  (top ? text(40, 22, 400, 2, LINE) : '') + (bottom ? text(40, H - 34, 400, 2, LINE) : '')

const sketches = {
  postText: () =>
    bg() +
    head(40, 34, 220) +
    text(40, 60, 400, 4) +
    head(40, 118, 160, INK, 9) +
    text(40, 138, 400, 3) +
    [0, 1, 2]
      .map(
        (i) =>
          circle(48, 186 + i * 16, 3, ROYAL) + rect(58, 183 + i * 16, 260 - i * 40, 5, GREY, 2.5),
      )
      .join('') +
    text(40, 244, 400, 3),

  postChapter: () =>
    bg() +
    context(true, false) +
    line(40, 64, 440, 64) +
    rect(40, 84, 18, 8, ROYAL, 2) +
    eyebrow(64, 85, ROYAL, 70) +
    head(40, 104, 300, INK, 22) +
    head(40, 134, 200, INK, 22) +
    text(40, 172, 360, 2) +
    text(40, 222, 400, 4, LINE),

  postKeyLine: () =>
    bg() +
    context() +
    rect(40, 86, 5, 128, ROYAL, 2) +
    head(62, 92, 360, INK, 20) +
    head(62, 122, 330, INK, 20) +
    head(62, 152, 220, INK, 20) +
    text(62, 192, 160, 1),

  postCallout: () =>
    bg() +
    context() +
    rect(
      40,
      70,
      400,
      170,
      '#FDF5E8',
      8,
      ` stroke="${AMBER}" stroke-opacity="0.5" stroke-width="1.5"`,
    ) +
    rect(40, 70, 6, 170, AMBER, 3) +
    circle(80, 106, 16, AMBER) +
    path('M80 98 v9 M80 113 v1', WHITE, 3) +
    head(108, 96, 150, INK, 11) +
    text(108, 122, 300, 5),

  postColumns: () =>
    bg() +
    head(40, 30, 180) +
    cols(3, 18)
      .map(({ x, w }) => photo(x, 62, w, 86) + head(x, 162, w - 30, INK, 9) + text(x, 182, w, 5))
      .join(''),

  postChecklist: () =>
    bg() +
    head(40, 30, 180) +
    [
      [40, tick],
      [256, cross],
    ]
      .map(
        ([x, mark]) =>
          head(x, 64, 70, INK, 9) +
          [0, 1, 2, 3]
            .map(
              (i) =>
                mark(x + 8, 98 + i * 50) +
                rect(x + 24, 94 + i * 50, 140, 7, INK, 3) +
                rect(x + 24, 106 + i * 50, 110, 5, GREY, 2.5),
            )
            .join(''),
      )
      .join(''),

  postSteps: () =>
    bg() +
    head(40, 30, 180) +
    line(56, 76, 56, 268, LINE, 2) +
    [0, 1, 2, 3]
      .map(
        (i) =>
          circle(56, 76 + i * 64, 13, i === 0 ? ROYAL : WHITE) +
          (i === 0
            ? ''
            : `<circle cx="56" cy="${76 + i * 64}" r="13" fill="none" stroke="${ROYAL}" stroke-width="2"/>`) +
          rect(50, 73 + i * 64, 12, 6, i === 0 ? WHITE : ROYAL, 2) +
          eyebrow(84, 66 + i * 64, ROYAL, 50) +
          rect(84, 76 + i * 64, 220, 8, INK, 3) +
          rect(84, 90 + i * 64, 300, 5, GREY, 2.5),
      )
      .join(''),

  postQuote: () =>
    bg() +
    context() +
    rect(40, 62, 400, 186, NIGHT, 8) +
    `<text x="64" y="118" font-family="Georgia, serif" font-size="60" fill="${IRIS}">“</text>` +
    head(64, 120, 340, WHITE, 14) +
    head(64, 142, 320, WHITE, 14) +
    head(64, 164, 200, WHITE, 14) +
    circle(80, 214, 14, IRIS) +
    rect(102, 208, 120, 6, WHITE, 3) +
    rect(102, 220, 80, 5, DIM, 2.5),

  postPicture: () => bg() + context() + photo(40, 60, 400, 168) + text(40, 240, 220, 1),

  postPictureText: () =>
    bg() +
    context() +
    photo(40, 66, 186, 168) +
    head(250, 86, 170) +
    text(250, 112, 190, 5) +
    button(250, 178, 90),

  postGallery: () =>
    bg() +
    head(40, 26, 140) +
    [0, 1]
      .map((r) =>
        cols(3, 12)
          .map(({ x, w }, i) =>
            photo(x, 56 + r * 128, w, 116, [IRIS, VIOLET, IRIS, VIOLET, IRIS, VIOLET][r * 3 + i]),
          )
          .join(''),
      )
      .join(''),

  postBeforeAfter: () =>
    bg() +
    context() +
    rect(40, 60, 400, 180, DIM, 8) +
    photo(240, 60, 200, 180, IRIS) +
    rect(40, 60, 200, 180, GREY, 8) +
    rect(54, 74, 52, 16, INK, 3) +
    rect(374, 74, 52, 16, ROYAL, 3) +
    rect(238, 60, 4, 180, ROYAL) +
    circle(240, 150, 18, ROYAL) +
    `<circle cx="240" cy="150" r="18" fill="none" stroke="${WHITE}" stroke-width="3"/>` +
    path('M234 144 l-6 6 l6 6 M246 144 l6 6 l-6 6', WHITE, 2.5),

  postVideo: () =>
    bg() +
    context() +
    rect(40, 56, 400, 196, NIGHT, 8) +
    rect(40, 196, 400, 56, INK, 0, ' opacity="0.5"') +
    circle(240, 140, 30, ROYAL) +
    `<path d="M232 126 L254 140 L232 154 Z" fill="${WHITE}"/>` +
    head(60, 218, 180, WHITE, 10),

  postTable: () => {
    const x = 40
    const widths = [120, 140, 140]
    let s = bg() + head(40, 26, 160) + card(x, 54, 400, 220)
    s +=
      rect(x, 54, 400, 38, LINE, 6) +
      rect(x + 260, 54, 140, 220, ROYAL, 0, ' opacity="0.1"') +
      rect(x + 260, 54, 140, 38, ROYAL)
    let cx = x + 16
    widths.forEach((w, c) => {
      s += rect(cx, 68, w - 50, 8, c === 2 ? WHITE : INK, 3)
      for (let r = 0; r < 4; r++)
        s += rect(cx, 110 + r * 44, w - (c === 0 ? 40 : 30 + r * 6), 6, c === 0 ? INK : GREY, 3)
      cx += w
    })
    for (let r = 1; r < 4; r++) s += line(x, 92 + r * 44, x + 400, 92 + r * 44)
    return s
  },

  postNumbers: () =>
    bg() +
    head(40, 30, 180) +
    cols(3, 14)
      .map(
        ({ x, w }) =>
          card(x, 70, w, 160) +
          head(x + 16, 92, w - 60, ROYAL, 34) +
          rect(x + 16, 144, w - 40, 8, INK, 3) +
          text(x + 16, 168, w - 32, 2),
      )
      .join(''),

  postCta: () =>
    bg() +
    context() +
    rect(40, 70, 400, 170, ROYAL, 8) +
    head(68, 104, 220, WHITE, 18) +
    head(68, 130, 160, WHITE, 18) +
    text(68, 166, 200, 2, IRIS) +
    rect(330, 140, 86, 24, WHITE, 3) +
    rect(344, 149, 58, 6, ROYAL, 3),

  postCards: () =>
    bg() +
    head(40, 30, 180) +
    cols(3, 14)
      .map(
        ({ x, w }) =>
          card(x, 66, w, 200) +
          photo(x + 1, 67, w - 2, 80) +
          head(x + 14, 162, w - 40, INK, 9) +
          text(x + 14, 184, w - 28, 3),
      )
      .join(''),

  postFaqs: () =>
    bg() +
    head(40, 30, 200) +
    [0, 1, 2, 3]
      .map((i) => {
        const y = 66 + i * 54
        return (
          line(40, y, 440, y) +
          rect(40, y + 18, 240 - i * 20, 9, INK, 3) +
          card(406, y + 12, 22, 22, WHITE) +
          path(`M411 ${y + 23} h12 ${i === 0 ? '' : `M417 ${y + 17} v12`}`, ROYAL, 2) +
          (i === 0 ? text(40, y + 36, 320, 1) : '')
        )
      })
      .join('') +
    line(40, 282, 440, 282),

  postForm: () =>
    bg() +
    context() +
    card(40, 56, 400, 200) +
    head(64, 76, 160) +
    [0, 1]
      .map(
        (i) =>
          rect(64 + i * 180, 110, 50, 5, DIM, 2.5) +
          rect(64 + i * 180, 122, 168, 28, PAPER, 4, ` stroke="${LINE}"`),
      )
      .join('') +
    rect(64, 164, 50, 5, DIM, 2.5) +
    rect(64, 176, 348, 28, PAPER, 4, ` stroke="${LINE}"`) +
    button(64, 220, 100),
}

mkdirSync(out, { recursive: true })
for (const [slug, draw] of Object.entries(sketches)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${draw()}</svg>\n`
  writeFileSync(join(out, `${slug}.svg`), svg)
}
console.log(`Drew ${Object.keys(sketches).length} sketches into ${out}`)
