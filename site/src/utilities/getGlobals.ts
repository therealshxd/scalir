import type { Config } from 'src/payload-types'

import configPromise from '@payload-config'
import { type DataFromGlobalSlug, getPayload } from 'payload'
import { cache } from 'react'

import { getCachedGlobal } from '@/core/cache'

type Global = keyof Config['globals']

/**
 * Reads a global once per request (React `cache`), with no cross-request
 * cache, so admin edits show on the next page view. Server-side only: it
 * bypasses access control, e.g. for Site settings, which the API keeps private.
 */
export const getGlobal = cache(
  async <T extends Global>(slug: T, depth = 1): Promise<DataFromGlobalSlug<T>> => {
    const payload = await getPayload({ config: configPromise })
    return payload.findGlobal({ slug, depth })
  },
)

/**
 * Site settings, from the same cached copy the core reads (`getCachedGlobal`, cleared when the
 * global is saved), so the layout, the footer and the forms on a page never disagree.
 */
export const getSiteSettings = () => getCachedGlobal('site-settings', 1)()
