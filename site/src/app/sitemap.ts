import type { MetadataRoute } from 'next'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { extraSitemapPaths, publicCollections } from '@/core.content'
import { comingSoonActive } from '@/core/coming-soon/active'
import { switchedOn } from '@/core/features'
import { type AnyDoc, liveCollections } from '@/core/seo/content'
import { canonicalPath } from '@/core/canonical'
import { getServerSideURL } from '@/core/url'

// /sitemap.xml: every published item in the collections listed in src/core.content.ts, leaving
// out anything ticked "Hide from search engines", then the site's own routes it lists there
// (`extraSitemapPaths`, e.g. a blog index). Built on each request, so it is always current.
// While the coming soon page is up every address shows it, so only the home page is listed.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = getServerSideURL()
  if (await comingSoonActive()) return [{ priority: 1, url: `${url}/` }]

  const payload = await getPayload({ config: configPromise })
  const collections = await switchedOn(liveCollections(publicCollections))
  const [extras, lists] = await Promise.all([
    extraSitemapPaths(payload),
    Promise.all(
      collections.map((collection) =>
        payload.find({
          collection: collection.slug,
          depth: 0,
          limit: 5000,
          // Public access: published items only
          overrideAccess: false,
          pagination: false,
          where: { 'meta.noindex': { not_equals: true } },
        }),
      ),
    ),
  ])

  return [
    ...collections.flatMap((collection, i) =>
      (lists[i].docs as AnyDoc[]).flatMap((doc) => {
        const path = collection.path(doc)
        if (!path) return []
        return [
          {
            lastModified: doc.updatedAt,
            priority: path === '/' ? 1 : (collection.priority ?? 0.5),
            url: `${url}${canonicalPath(path)}`,
          },
        ]
      }),
    ),
    ...extras.map(({ lastModified, path, priority }) => ({
      lastModified,
      priority: priority ?? 0.5,
      url: `${url}${canonicalPath(path)}`,
    })),
  ]
}
