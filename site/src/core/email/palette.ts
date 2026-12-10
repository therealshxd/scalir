import { site } from '@/site.config'

import type { ColourRole } from '../site'

// The brand colours emails are drawn in, from src/site.config.ts (email.palette), in hex because
// email clients don't read OKLCH or CSS variables. The email design picks from these by name, so
// editors choose "Hot magenta", not a code.

export type { ColourRole }

const palette = site.email.palette as Record<string, { hex: string; label: string }>

export const brandColours = palette

export const brandColourOptions = Object.entries(palette).map(([value, { label }]) => ({
  label,
  value,
}))

/** Each part of an email and its brand colour unless the design says otherwise. */
export const defaultColourNames = site.email.defaults

/** A colour name as hex, falling back to the role's default. */
export const colourHex = (name: string | null | undefined, role: ColourRole) =>
  (palette[name ?? ''] ?? palette[defaultColourNames[role]] ?? { hex: '#000000' }).hex
