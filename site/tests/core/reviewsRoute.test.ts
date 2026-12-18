import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// POST /next/place-reviews (src/core/reviews/route.ts): the place comes from the settings, only this
// site's pages may ask, one visitor 20 times a day, no limit for the whole site

let visitor = ''
let card: Record<string, unknown> = { enabled: true, placeId: 'ChIJgeSPv3fWAAoR-uol88lIqfI' }
vi.mock('@/core/maps/maps', () => ({ getPlacesKey: async () => 'made-up' }))
vi.mock('@/core/spam/spam', () => ({ clientIp: async () => visitor }))
vi.mock('@/core/modules', () => ({ hasModule: () => true, isModuleOn: () => card.enabled === true }))
vi.mock('@/core/cache', () => ({
  getCachedGlobal: () => async () => ({ features: { reviews: card } }),
}))

describe('POST /next/place-reviews', () => {
  const google = vi.fn(async (_url: string) => new Response('{}', { status: 500 }))
  let ask: (from: string, site?: string) => Promise<number>

  beforeEach(async () => {
    vi.resetModules()
    google.mockClear()
    card = { enabled: true, placeId: 'ChIJgeSPv3fWAAoR-uol88lIqfI' }
    vi.stubGlobal('fetch', google)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { placeReviews } = await import('@/core/reviews/route')
    ask = async (from, site = 'same-origin') => {
      visitor = from
      const headers = { 'sec-fetch-site': site }
      return (await placeReviews(new Request('http://x/', { headers, method: 'POST' }))).status
    }
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('asks Google about the place in the settings, never one from the request', async () => {
    await ask('one')
    expect(String(google.mock.calls[0][0])).toContain('/places/ChIJgeSPv3fWAAoR-uol88lIqfI?')
  })

  it('answers only this site’s own pages', async () => {
    expect(await ask('one', 'cross-site')).toBe(403)
    expect(google).not.toHaveBeenCalled()
  })

  it('answers a browser that doesn’t say where it’s from, when its origin is this site', async () => {
    const { placeReviews } = await import('@/core/reviews/route')
    const { getServerSideURL } = await import('@/core/url')
    visitor = 'old safari'
    const from = (origin?: string) =>
      placeReviews(new Request('http://x/', { headers: origin ? { origin } : {}, method: 'POST' }))
    expect((await from(new URL(getServerSideURL()).origin)).status).toBe(502)
    expect((await from('https://elsewhere.example')).status).toBe(403)
    expect((await from()).status).toBe(403)
  })

  it('says off when switched off or without a usable place', async () => {
    card = { enabled: false, placeId: 'ChIJgeSPv3fWAAoR-uol88lIqfI' }
    expect(await ask('one')).toBe(404)
    card = { enabled: true, placeId: '../../admin' }
    expect(await ask('one')).toBe(404)
    expect(google).not.toHaveBeenCalled()
  })

  it('lets one visitor ask 20 times a day', async () => {
    for (let i = 0; i < 20; i++) expect(await ask('one')).toBe(502)
    expect(await ask('one')).toBe(429)
    expect(await ask('two')).toBe(502)
    expect(google).toHaveBeenCalledTimes(21)
  })

  it('has no limit for the whole site', async () => {
    for (let i = 0; i < 100; i++) expect(await ask(`visitor ${i}`)).toBe(502)
    expect(google).toHaveBeenCalledTimes(100)
  })
})

describe('the settings helpers', () => {
  it('turns the site’s locale into Google’s language and region', async () => {
    const { googleLocale } = await import('@/core/reviews/data')
    expect(googleLocale('en-GB')).toEqual({ language: 'en', region: 'GB' })
    expect(googleLocale('en-us')).toEqual({ language: 'en', region: 'US' })
    expect(googleLocale('de')).toEqual({ language: 'de', region: '' })
  })

  it('takes only a place ID that looks like one', async () => {
    const { placeIdOf } = await import('@/core/reviews/data')
    expect(placeIdOf({ placeId: ' ChIJgeSPv3fWAAoR-uol88lIqfI ' })).toBe('ChIJgeSPv3fWAAoR-uol88lIqfI')
    expect(placeIdOf({ placeId: 'short' })).toBeNull()
    expect(placeIdOf({ placeId: 'ChIJ/../../admin?x=1234567890' })).toBeNull()
    expect(placeIdOf({})).toBeNull()
  })
})
