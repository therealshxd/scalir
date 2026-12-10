// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { layoutBlocks } from '@/blocks/layoutBlocks'
import { publicCollections } from '@/core.content'
import { hasModule } from '@/core/modules'
import { pathIn } from '@/core/seo/content'
import { site } from '@/site.config'
import { businessExtras } from '@/utilities/structuredData'

// What the service boilerplate gives the core: each collection's page address (sitemap, llms.txt,
// redirects), the business's own structured data, and its FAQ section's fields

describe('page addresses', () => {
  it('puts each collection at its route', () => {
    expect(pathIn(publicCollections, 'pages', { id: 1, slug: 'home' })).toBe('/')
    expect(pathIn(publicCollections, 'pages', { id: 2, slug: 'about' })).toBe('/about')
    expect(pathIn(publicCollections, 'services', { id: 3, slug: 'cleaning' })).toBe(
      '/services/cleaning',
    )
    expect(pathIn(publicCollections, 'posts', { id: 4, slug: 'a-guide' })).toBe('/posts/a-guide')
    expect(pathIn(publicCollections, 'pages', { id: 6, slug: null })).toBeNull()
  })

  // Jobs only exist with the careers module (src/site.config.ts → modules)
  it.runIf(hasModule('careers'))('puts jobs under /careers', () => {
    expect(pathIn(publicCollections, 'jobs', { id: 5, slug: 'site-manager' })).toBe(
      '/careers/site-manager',
    )
  })

  it.runIf(hasModule('careers'))('sums up an open role for llms.txt with its key facts', () => {
    const { llms } = publicCollections.find((c) => (c.slug as string) === 'jobs')!
    const summary = llms ? llms.summary : undefined
    expect(
      summary?.({
        id: 1,
        summary: 'Days on site.',
        location: 'London',
        pay: { min: 13.5, max: 15, period: 'hour' },
      }),
    ).toBe('Days on site. (London; £13.50 – £15 per hour)')
  })
})

type Extras = {
  knowsAbout: string[]
  hasOfferCatalog: { name: string; itemListElement: { itemOffered: object }[] }
  employee: object[]
}

describe('the business in structured data', () => {
  it('lists the services and team when there are some', () => {
    const extras = businessExtras({
      services: [{ title: 'Cleaning', slug: 'cleaning', summary: 'Offices and homes.' }],
      team: [{ name: 'Sam Example', role: 'Director', photo: null }],
    }) as unknown as Extras
    expect(extras.knowsAbout).toEqual(['Cleaning'])
    expect(extras.hasOfferCatalog.name).toBe(site.serviceCatalogueName)
    expect(extras.hasOfferCatalog.itemListElement[0].itemOffered).toMatchObject({
      name: 'Cleaning',
      description: 'Offices and homes.',
    })
    expect(extras.employee[0]).toMatchObject({ name: 'Sam Example', jobTitle: 'Director' })
  })

  it('adds nothing without them', () => {
    expect(businessExtras({})).toEqual({})
  })
})

describe('the FAQ section', () => {
  it('has the design’s section header and the core’s one-page questions', () => {
    for (const collection of ['pages', 'services'] as const) {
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
