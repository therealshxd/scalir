// A page's address, from its slug and folder. Plain functions with no imports, so the Payload
// config (src/core.content.ts) and the tests can use them.

export type PageFolder = 'convert'

/**
 * Folderless slugs that belong to something else on scalir.org: the tool's files (/apps/…), the
 * admin, the API, Next's own routes and the folder.
 */
export const RESERVED_SLUGS = ['apps', 'admin', 'api', 'next', 'convert'] as const

/** `home` is `/`, no folder is `/<slug>`, a folder is `/<folder>/<slug>`. Null with no slug. */
export function pagePath(doc: { slug?: string | null; folder?: PageFolder | null }): string | null {
  if (!doc.slug) return null
  if (doc.slug === 'home') return '/'
  return doc.folder ? `/${doc.folder}/${doc.slug}` : `/${doc.slug}`
}

/** Why this slug and folder can't be a page's address, or null if they can. */
export function checkPagePath(doc: {
  slug?: string | null
  folder?: PageFolder | null
}): string | null {
  if (doc.folder || !doc.slug) return null
  if (doc.slug === 'convert') {
    return 'This address is reserved: it is used by the convert folder. Pick another slug.'
  }
  if ((RESERVED_SLUGS as readonly string[]).includes(doc.slug)) {
    return `This address is reserved: /${doc.slug} is used by the site itself or another service. Pick another slug.`
  }
  return null
}

export const pathTakenMessage = (path: string, title: string) =>
  `The address ${path} is already used by the page “${title}”.`

const safeDecode = (segment: string) => {
  try {
    return decodeURIComponent(segment)
  } catch {
    // A malformed escape matches no page, so it gets the 404
    return segment
  }
}

/** The path of a request for the catch-all route: its segments decoded and joined, `/` with none. */
export function requestPath(segments?: string[] | null): string {
  if (!segments?.length) return '/'
  return '/' + segments.map(safeDecode).join('/')
}
