import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { notFound, permanentRedirect } from 'next/navigation'
import { type CollectionSlug, getPayload } from 'payload'

import { publicCollections } from '@/core.content'

import { databaseKey } from './cache'
import { canonicalPath } from './canonical'
import { pathIn, type AnyDoc } from './seo/content'

// Redirects (admin → Redirects, from the redirects plugin in ./plugins.ts): an old address sends
// visitors to a page on the site or another URL. Checked by each site's catch-all page before it
// gives up with a 404.

/** Every redirect, cached together and cleared when one is saved (./hooks.ts). */
const getCachedRedirects = unstable_cache(
  async () => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'redirects',
      depth: 1,
      limit: 0,
      pagination: false,
    })
    return docs
  },
  ['redirects', databaseKey],
  { tags: ['redirects'] },
)

/** An address without its trailing slash (but `/` itself), to compare `/old-page/` with `/old-page`. */
const unslashed = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/**
 * Follows a redirect for `url` if there is one, permanently (308, which search engines treat as a
 * 301: an old address's ranking moves to the new one). A redirect entered with or without the
 * trailing slash matches either spelling (`/old-page/`, as imported from WordPress, or `/old-page`),
 * an exact match first, so an old address is one hop; otherwise shows the 404 page (or nothing, with
 * `disableNotFound`). The target page's address comes from src/core.content.ts, so a redirect to a
 * news post or a gallery lands on its real path.
 */
export async function PayloadRedirects({
  disableNotFound,
  url,
}: {
  disableNotFound?: boolean
  url: string
}) {
  const redirects = await getCachedRedirects()
  const item =
    redirects.find((r) => r.from === url) ??
    redirects.find((r) => unslashed(r.from) === unslashed(url))

  // The admin keeps both a page and a URL when the type is switched, so the type decides
  const to = item?.to
  if (to?.url && to.type !== 'reference') permanentRedirect(canonicalPath(to.url))

  const reference = to?.type !== 'custom' ? to?.reference : null
  if (reference) {
    let doc = reference.value as AnyDoc | number | string
    if (typeof doc !== 'object') {
      const payload = await getPayload({ config: configPromise })
      doc = (await payload
        .findByID({
          collection: reference.relationTo as CollectionSlug,
          depth: 0,
          disableErrors: true,
          id: doc,
        })
        .catch(() => null)) as AnyDoc
    }
    const path = pathIn(publicCollections, reference.relationTo, doc as AnyDoc | null)
    if (path) permanentRedirect(canonicalPath(path))
  }

  if (disableNotFound) return null
  notFound()
}
