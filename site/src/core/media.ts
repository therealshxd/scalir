import type { Media } from '@/payload-types'

/**
 * An upload's address for the page, with `cacheTag` (its `updatedAt`) as a query so a replaced file
 * isn't served from a cache. Local paths stay relative, so Next's image optimiser treats them as
 * local (Next 16 blocks private addresses through `remotePatterns`). With S3 storage the address
 * already has a query (`?prefix=media`), so the tag joins it with `&`.
 */
export const mediaUrl = (url: string | null | undefined, cacheTag?: string | null) => {
  if (!url) return ''
  if (!cacheTag) return url
  return `${url}${url.includes('?') ? '&' : '?'}${encodeURIComponent(cacheTag)}`
}

/** The upload, when it came populated with the document. */
export const loaded = (m: Media | number | string | null | undefined) =>
  m && typeof m === 'object' && m.url ? m : null
