import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ATTRIBUTION_FIELD,
  attributionData,
  attributionFrom,
  cleanAttribution,
} from '@/core/attribution/fields'

const visit = (address: string) => window.history.replaceState(null, '', address)

// Each test gets a fresh copy of the browser side: it remembers the tags it has seen in memory
let client: typeof import('@/core/attribution/client')
beforeEach(async () => {
  vi.resetModules()
  client = await import('@/core/attribution/client')
})
afterEach(() => {
  sessionStorage.clear()
  visit('/')
})

describe('campaign tags', () => {
  it('keeps only the known tags, trimmed, and a landing page on this site', () => {
    expect(
      cleanAttribution({
        utm_source: ' google ',
        utm_campaign: 'x'.repeat(300),
        gclid: 'abc\u0000123',
        other: 'dropped',
        landingPage: '/services/seo',
      }),
    ).toEqual({
      gclid: 'abc123',
      landingPage: '/services/seo',
      utm_campaign: 'x'.repeat(200),
      utm_source: 'google',
    })
    expect(cleanAttribution({ utm_source: 'a', landingPage: '//evil.test/x' })).toEqual({
      utm_source: 'a',
    })
    expect(cleanAttribution({ utm_source: 'a', landingPage: '/\\evil.test' })).toEqual({
      utm_source: 'a',
    })
  })

  it('is nothing without a tag, or when the field is not JSON', () => {
    expect(cleanAttribution({ landingPage: '/' })).toBeNull()
    expect(cleanAttribution('not json')).toBeNull()
    expect(cleanAttribution('["utm_source"]')).toBeNull()
    expect(cleanAttribution(null)).toBeNull()
  })

  it('reads the hidden field a form sent, and saves every tag set or cleared', () => {
    const data = new FormData()
    data.set(ATTRIBUTION_FIELD, JSON.stringify({ utm_medium: 'cpc' }))
    expect(attributionFrom(data)).toEqual({ utm_medium: 'cpc' })
    expect(attributionFrom(new FormData())).toBeNull()
    expect(attributionData({ utm_medium: 'cpc' })).toMatchObject({
      gclid: null,
      landingPage: null,
      utm_medium: 'cpc',
      utm_source: null,
    })
  })

  it("sends the page's own tags, and stores nothing without consent", () => {
    visit('/lp/offer?utm_source=meta&utm_campaign=spring&fbclid=F1')
    client.syncAttribution(false)
    expect(client.currentAttribution()).toEqual({
      fbclid: 'F1',
      landingPage: '/lp/offer',
      utm_campaign: 'spring',
      utm_source: 'meta',
    })
    expect(sessionStorage.length).toBe(0)
    visit('/contact')
    client.syncAttribution(false)
    expect(client.currentAttribution()).toBeNull()
  })

  it('keeps the tags for the visit once cookies are accepted, even on a later page', () => {
    visit('/lp/offer?utm_source=google&gclid=G1')
    client.syncAttribution(false)
    visit('/services')
    client.syncAttribution(true)
    visit('/contact')
    expect(client.currentAttribution()).toEqual({
      gclid: 'G1',
      landingPage: '/lp/offer',
      utm_source: 'google',
    })
  })

  it('forgets the kept tags when consent is taken back or asked for again', () => {
    visit('/lp/offer?utm_source=meta')
    client.syncAttribution(true)
    visit('/contact')
    expect(client.currentAttribution()).toEqual({ landingPage: '/lp/offer', utm_source: 'meta' })
    client.syncAttribution(false)
    expect(client.currentAttribution()).toBeNull()
  })
})
