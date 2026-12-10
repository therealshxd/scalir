import type { MetadataRoute } from 'next'

import { getCachedGlobal } from '@/core/cache'
import { isHiddenFromSearch } from '@/core/seo/meta'
import { getServerSideURL } from '@/core/url'

// /robots.txt, served on request (never generated at build) so Site settings → SEO's "Hide the
// whole site" switch and the NOINDEX flag take effect straight away.
export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getCachedGlobal('site-settings')()
  if (isHiddenFromSearch(settings)) return { rules: { disallow: '/', userAgent: '*' } }

  const url = getServerSideURL()
  return {
    // Uploads are served under /api/media/file/: allowed (the longer rule wins), so search engines
    // can fetch the photos the pages and their social cards show
    rules: { allow: ['/', '/api/media/file/'], disallow: ['/admin', '/api', '/next'], userAgent: '*' },
    sitemap: `${url}/sitemap.xml`,
  }
}
