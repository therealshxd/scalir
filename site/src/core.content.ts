import type { Payload } from 'payload'

import type { FormRoute } from '@/core/forms/routes'
import { faqLlmsSection } from '@/core/faqs/llms'
import type { LlmsSection, PublicCollection, SitemapPath } from '@/core/seo/content'

// The collections with pages of their own, for the core's sitemap, llms.txt, redirects and SEO
// previews (src/core/seo/content.ts). No config imports: the Payload config loads this.

export const publicCollections: PublicCollection[] = [
  {
    slug: 'pages',
    label: 'Pages',
    path: (doc) => (doc.slug === 'home' ? '/' : doc.slug ? `/${doc.slug}` : null),
    priority: 0.7,
    llms: { summary: (doc) => doc.meta?.description || doc.hero?.lead },
  },
]

/** Every public route is a page. */
export const extraSitemapPaths = async (_payload: Payload): Promise<SitemapPath[]> => []

/** No forms here go to a record's own address. */
export const formRoutes: FormRoute[] = []

/** The FAQs, after the collections. */
export const extraLlmsSections = async (payload: Payload): Promise<LlmsSection[]> =>
  faqLlmsSection(payload, 'Frequently asked questions')
