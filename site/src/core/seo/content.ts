import type { CollectionSlug } from 'payload'

import type { ModuleName } from '../site'

/** A document as the core sees it: enough to link to it and describe it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyDoc = Record<string, any> & { id: number | string; slug?: string | null }

/**
 * A collection whose items have their own page. Each site lists them in src/core.content.ts, and
 * the core uses the list for the sitemap, llms.txt, the SEO plugin's preview links and the
 * redirects plugin. Each needs the SEO tab (`seoTab` in src/core/fields/seo.ts) and a `slug`.
 */
export type PublicCollection = {
  slug: CollectionSlug
  /** Plural, as a heading in llms.txt, e.g. "Events" */
  label: string
  /** The item's path on the site, or null when it has none (e.g. no slug yet) */
  path: (doc: AnyDoc) => string | null
  /** Sitemap priority, 0 to 1 (the home page is always 1) */
  priority?: number
  /** In llms.txt: newest first by this field, how many, and a one-line summary of each */
  llms?:
    false | { sort?: string; limit?: number; summary?: (doc: AnyDoc) => string | null | undefined }
  /**
   * false: the site has no pages for it right now (a feature that is off), so it's left out of the
   * sitemap and llms.txt. It stays in the redirects plugin, so the database is the same either way
   */
  live?: boolean
  /** A module's collection: left out of the sitemap and llms.txt while the module is switched off */
  feature?: ModuleName
}

/** The collections whose pages are on the site now (not `live: false`). */
export const liveCollections = (list: PublicCollection[]) => list.filter((c) => c.live !== false)

const oneLine = (s?: string | null) => (s || '').replace(/\s*\n\s*/g, ' ').trim()

/** The summary llms.txt and other lists use when a collection names none: the SEO description. */
export const defaultSummary = (doc: AnyDoc) =>
  oneLine(doc.meta?.description || doc.summary || doc.excerpt || doc.description)

/** The path of an item in one of the listed collections. */
export const pathIn = (
  collections: PublicCollection[],
  slug: string,
  doc: AnyDoc | null | undefined,
) => {
  if (!doc) return null
  return collections.find((c) => c.slug === slug)?.path(doc) ?? null
}

/** More for llms.txt, after the collections (e.g. FAQs, open roles): a heading and its lines. */
export type LlmsSection = { heading: string; lines: string[] }

/** One of the site's own routes for the sitemap that isn't an item in a collection (a blog index). */
export type SitemapPath = { path: string; priority?: number; lastModified?: string }
