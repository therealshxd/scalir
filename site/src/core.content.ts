import type { Payload } from 'payload'

import { pagePath } from '@/utilities/pagePath'

import type { FormRoute } from '@/core/forms/routes'
import { faqLlmsSection } from '@/core/faqs/llms'
import type { LlmsSection, PublicCollection, SitemapPath } from '@/core/seo/content'

// The collections with pages of their own, for the core's sitemap, llms.txt, redirects and SEO
// previews (src/core/seo/content.ts). No config imports: the Payload config loads this.

export const publicCollections: PublicCollection[] = [
  {
    slug: 'pages',
    label: 'Pages',
    // The saved path, or the one the slug and folder give a page saved before the field existed
    path: (doc) => doc.path ?? pagePath(doc),
    priority: 0.8,
    llms: { summary: (doc) => doc.meta?.description || doc.hero?.lead },
  },
]

/** Every public route is a page. */
export const extraSitemapPaths = async (_payload: Payload): Promise<SitemapPath[]> => []

/** No forms here go to a record's own address. */
export const formRoutes: FormRoute[] = []

/** The FAQs, after the collections. */
export const extraLlmsSections = async (payload: Payload): Promise<LlmsSection[]> => {
  // The introduction and key facts (admin → llms.txt introduction), then the FAQs
  const intro = await payload.findGlobal({ slug: 'llms-intro', depth: 0 })
  const paragraphs = (intro.introduction ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
  const facts = (intro.keyFacts ?? []).map(({ fact }) => `- ${fact}`)
  return [
    { heading: intro.introHeading || 'About', lines: paragraphs.flatMap((p) => [p, '']).slice(0, -1) },
    { heading: intro.keyFactsHeading || 'Key facts', lines: facts },
    ...(await faqLlmsSection(payload, 'Frequently asked questions')),
    {
      heading: 'Source',
      lines: ['- [GitHub repository](https://github.com/therealshxd/scalir): Source code (TypeScript, Svelte, Rust/Tauri), MIT licensed.'],
    },
  ]
}
