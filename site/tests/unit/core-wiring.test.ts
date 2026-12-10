// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { layoutBlocks } from '@/blocks/layoutBlocks'
import { publicCollections } from '@/core.content'
import { pathIn } from '@/core/seo/content'

// What the service boilerplate gives the core: each collection's page address (sitemap, llms.txt,
// redirects), and its FAQ section's fields

describe('page addresses', () => {
  it('puts each collection at its route', () => {
    expect(pathIn(publicCollections, 'pages', { id: 1, slug: 'home' })).toBe('/')
    expect(pathIn(publicCollections, 'pages', { id: 2, slug: 'about' })).toBe('/about')
    expect(pathIn(publicCollections, 'pages', { id: 6, slug: null })).toBeNull()
  })
})

describe('the FAQ section', () => {
  it('has the design’s section header and the core’s one-page questions', () => {
    for (const collection of ['pages'] as const) {
      const faq = layoutBlocks(collection).find((b) => b.slug === 'faq')!
      const names = faq.fields.flatMap((f) =>
        'name' in f
          ? [f.name]
          : 'fields' in f
            ? f.fields.flatMap((g) => ('name' in g ? [g.name] : []))
            : [],
      )
      expect(names).toEqual(
        expect.arrayContaining(['hideSection', 'eyebrow', 'heading', 'questions', 'anchor']),
      )
    }
  })
})
