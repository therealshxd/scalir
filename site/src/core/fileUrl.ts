import type { CollectionAfterReadHook } from 'payload'

/**
 * A file's address without the slash Payload adds to it. With `trailingSlash` on (next.config.ts),
 * Payload 3.91 ends every address it builds with a slash, files included
 * (`/api/media/file/photo.jpg/`). Next keeps files without one and redirects, and `next/image`
 * refuses a redirect (400), so every image on the site breaks (LESSONS → `trailingSlash: true`
 * breaks every image). Query and hash are left as they are.
 */
export const fileUrl = <T>(url: T): T => {
  if (typeof url !== 'string') return url
  const at = url.search(/[?#]/)
  const path = at === -1 ? url : url.slice(0, at)
  if (!path.endsWith('/') || path === '/') return url
  return (path.slice(0, -1) + (at === -1 ? '' : url.slice(at))) as T
}

/**
 * `afterRead` hook for any collection with uploads, on a site with `trailingSlash` on: the file's
 * address, its thumbnail's and each size's, without the slash. It runs after the field hooks that
 * build them, and only touches addresses the read returned.
 */
export const stripFileSlash: CollectionAfterReadHook = ({ doc }) => {
  if (!doc) return doc
  if (typeof doc.url === 'string') doc.url = fileUrl(doc.url)
  if (typeof doc.thumbnailURL === 'string') doc.thumbnailURL = fileUrl(doc.thumbnailURL)
  if (doc.sizes && typeof doc.sizes === 'object') {
    for (const size of Object.values(doc.sizes) as ({ url?: unknown } | null)[]) {
      if (typeof size?.url === 'string') size.url = fileUrl(size.url)
    }
  }
  return doc
}
