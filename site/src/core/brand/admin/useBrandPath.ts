'use client'

import { useField } from '@payloadcms/ui'

/**
 * The path of the brand group a field sits in (e.g. `brand` from `brand.fonts.heading`), so the
 * admin pieces can read and set its other fields wherever the group is.
 */
export function useBrandPath(depth: number) {
  const { path } = useField()
  return path.split('.').slice(0, -depth).join('.')
}

export const join = (base: string, rest: string) => (base ? `${base}.${rest}` : rest)
