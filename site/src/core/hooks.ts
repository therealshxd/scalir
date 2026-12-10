import type { CollectionAfterChangeHook, GlobalAfterChangeHook } from 'payload'

import { revalidateTag } from 'next/cache'

// Cache-clearing hooks for collections and globals. No config imports here: collections and
// globals load this while the Payload config itself is still loading.

/** Expires a cache tag now. Outside Next (a seed run with `payload run`) there's none to clear. */
const expire = (tag: string) => {
  try {
    revalidateTag(tag, { expire: 0 })
  } catch {
    // Not inside a Next server: nothing cached in this process
  }
}

/**
 * Clears every cached global. A seed calls this once its content is saved: saving a global during
 * a seed doesn't, because `context: { disableRevalidate: true }` stays on the seed's shared `req`,
 * and a page viewed before the seed commits would cache the old rows anyway. Left cached, they
 * point at images the seed has removed, such as the logo.
 */
export const clearCachedGlobals = () => expire('globals')

/** Clears a global's cached copy (`getCachedGlobal` in ./cache.ts) when it's saved. */
export const revalidateGlobal =
  (slug: string): GlobalAfterChangeHook =>
  ({ doc, req: { payload, context } }) => {
    if (!context.disableRevalidate) {
      payload.logger.info(`Revalidating ${slug}`)
      // Expire it now rather than serve one stale page: a page built from old Site settings could
      // offer one spam check while the server expects the other
      expire(`global_${slug}`)
      // The header and footer show its contact numbers and leave out switched-off modules' links
      if (slug === 'site-settings') expire('globals')
    }
    return doc
  }

/** Clears the cached redirects (./redirects.tsx) when one is saved. */
export const revalidateRedirects: CollectionAfterChangeHook = ({ doc, req: { payload } }) => {
  payload.logger.info('Revalidating redirects')
  expire('redirects')
  return doc
}
