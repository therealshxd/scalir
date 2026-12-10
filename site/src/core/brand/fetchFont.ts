import fs from 'node:fs/promises'
import path from 'node:path'

import { type GoogleFont, googleFont } from './googleFonts'

// A Google font's file, fetched once by this server and kept on disk (with the site's uploads, so
// it survives a redeploy where uploads are on disk), then served from the site's own address:
// visitors never contact Google (./googleFonts.ts). Only fonts.googleapis.com and fonts.gstatic.com
// are ever asked, for a family in the stored catalogue, in one of the file names below.

const FILE = /^(var|[1-9]00)\.woff2$/
const MAX_BYTES = 2 * 1024 * 1024
// Google sends woff2 only to a browser it recognises
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'

export const fontCacheDir = () => path.join(process.cwd(), 'public', 'media', '.fonts')

/** The font and weight a request names, or null when it names nothing we serve. */
export function fontRequest(key: string, file: string): { font: GoogleFont; weight: number | null } | null {
  const font = googleFont(key)
  const match = FILE.exec(file)
  if (!font || !match) return null
  if (match[1] === 'var') return font.variable ? { font, weight: null } : null
  const weight = Number(match[1])
  return !font.variable && font.weights.includes(weight) ? { font, weight } : null
}

/** A whole woff2 file: its signature, and the length its header gives. */
export const isWoff2 = (bytes: Uint8Array) =>
  bytes.length >= 48 &&
  Buffer.from(bytes.subarray(0, 4)).toString() === 'wOF2' &&
  Buffer.from(bytes).readUInt32BE(8) === bytes.length

/** The latin woff2 address in Google's CSS for one family and weight (or the variable range). */
export function latinWoff2(css: string) {
  const block = /\/\* latin \*\/\s*@font-face\s*\{([^}]*)\}/.exec(css)?.[1]
  const url = block && /url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+\.woff2)\)/.exec(block)?.[1]
  return url ?? null
}

/** The file's bytes: from disk, or fetched from Google once and kept. Null when Google has no such file. */
export async function fontFile(font: GoogleFont, weight: number | null) {
  const dir = path.join(fontCacheDir(), font.key)
  const name = weight === null ? 'var.woff2' : `${weight}.woff2`
  const file = path.join(dir, name)
  try {
    const kept = await fs.readFile(file)
    if (isWoff2(kept)) return kept
  } catch {
    // Not fetched yet
  }
  const axis = font.variable ? `wght@${font.variable[0]}..${font.variable[1]}` : `wght@${weight}`
  const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.family).replace(/%20/g, '+')}:${axis}&display=swap`
  const css = await fetch(cssUrl, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10_000) })
  if (!css.ok) return null
  const url = latinWoff2(await css.text())
  if (!url) return null
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  const bytes = Buffer.from(await res.arrayBuffer())
  if (!res.ok || bytes.length > MAX_BYTES || !isWoff2(bytes)) return null
  // Written whole to a file of its own, then moved into place: a request reading at the same time
  // never sees half a font (a rename is atomic on one disk)
  await fs.mkdir(dir, { recursive: true })
  const temp = path.join(dir, `.${name}.${process.pid}.${Date.now()}`)
  await fs.writeFile(temp, bytes)
  await fs.rename(temp, file)
  return bytes
}
