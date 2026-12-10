// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getAnalyticsConfig } from '@/core/analytics/config'
import { defaultShareImage, isHiddenFromSearch } from '@/core/seo/meta'
import { organisationSchema } from '@/core/seo/schema'
import { verificationCode } from '@/core/seo/verificationCode'
import type { SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

const settings = (data: Partial<SiteSetting>) => ({ socials: [], ...data }) as SiteSetting

afterEach(() => vi.unstubAllEnvs())

describe('search engines', () => {
  it('shares the uploaded image, then the site’s own, as full addresses', () => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://example.test')
    const uploaded = { seo: { defaults: { shareImage: { url: '/media/share.png' } } } } as never
    expect(defaultShareImage(settings(uploaded))).toBe('https://example.test/media/share.png')
    // A site with no file of its own shares nothing until one is uploaded
    expect(defaultShareImage(settings({}))).toBe(
      site.shareImage ? `https://example.test${site.shareImage}` : undefined,
    )
  })

  it('reads the verification code from the tag, the code or the DNS form', () => {
    expect(verificationCode('<meta name="google-site-verification" content="abc123" />')).toBe(
      'abc123',
    )
    expect(verificationCode('google-site-verification=abc123')).toBe('abc123')
    expect(verificationCode('<meta name="msvalidate.01" content="B1NG" />')).toBe('B1NG')
    expect(verificationCode('  abc123 ')).toBe('abc123')
    expect(verificationCode('')).toBeNull()
  })

  it('hides the site until the switch is turned off, and always on staging', () => {
    vi.stubEnv('NOINDEX', 'false')
    expect(isHiddenFromSearch(settings({}))).toBe(true)
    expect(isHiddenFromSearch(settings({ seo: { search: { hideSite: true } } } as never))).toBe(
      true,
    )
    expect(isHiddenFromSearch(settings({ seo: { search: { hideSite: false } } } as never))).toBe(
      false,
    )
    vi.stubEnv('NOINDEX', 'true')
    expect(isHiddenFromSearch(settings({ seo: { search: { hideSite: false } } } as never))).toBe(
      true,
    )
  })

  it('describes the organisation with its contacts and socials, unless switched off', () => {
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://site.test')
    const schema = organisationSchema(
      settings({
        contacts: [
          { email: 'press@site.test', label: 'Press' },
          {
            email: 'hello@site.test',
            label: 'General',
            phoneDial: '+441234567890',
            phoneDisplay: '01234 567890',
          },
        ],
        socials: [{ platform: 'instagram', url: 'https://instagram.com/x' }],
      } as never),
    )
    expect(schema?.['@graph'][0]).toMatchObject({
      '@type': site.schema.type,
      email: 'press@site.test',
      logo: 'https://site.test/icon.png',
      name: site.name,
      sameAs: ['https://instagram.com/x'],
      telephone: '+441234567890',
    })
    expect((schema?.['@graph'][0] as { contactPoint?: unknown[] }).contactPoint).toHaveLength(2)
    expect(
      organisationSchema(settings({ seo: { organisation: { enabled: false } } } as never)),
    ).toBeNull()
  })

  it('describes a business with no public address by its region and the areas it covers', () => {
    const own = site.schema
    Object.assign(site, { schema: { type: 'ProfessionalService', address: 'area' } })
    try {
      const org = organisationSchema(
        settings({
          seo: {
            organisation: {
              areasServed: [{ area: 'Surrey' }, { area: 'South West London' }],
              locality: 'Surrey',
              streetAddress: '1 Hidden Road',
            },
          },
        } as never),
      )?.['@graph'][0]
      expect(org).toMatchObject({
        '@type': 'ProfessionalService',
        address: {
          '@type': 'PostalAddress',
          addressCountry: site.country,
          addressRegion: 'Surrey',
        },
        areaServed: [
          { '@type': 'Place', name: 'Surrey' },
          { '@type': 'Place', name: 'South West London' },
        ],
      })
      // A street address left over from a full-address setup is never published
      expect(JSON.stringify(org)).not.toContain('Hidden Road')
    } finally {
      Object.assign(site, { schema: own })
    }
  })
})

describe('analytics', () => {
  const everything = {
    analytics: {
      ga4: { enabled: true, measurementId: 'G-ABC1234' },
      googleAds: {
        conversionId: 'AW-123456789',
        conversions: [{ event: 'form_submit', label: 'f1' }],
        enabled: true,
      },
      metaPixel: { enabled: true, pixelId: '1234567890' },
      tiktok: { enabled: false, pixelId: 'CABC123456' },
      umami: {
        enabled: true,
        scriptUrl: 'https://cloud.umami.is/script.js',
        websiteId: '4f6c2b6e-0000-4000-8000-000000000000',
      },
    },
  } as never

  it('loads only what is switched on, with the consent banner for the trackers that need it', () => {
    vi.stubEnv('NOINDEX', 'false')
    const config = getAnalyticsConfig(settings(everything))!
    expect(config.umami?.websiteId).toBe('4f6c2b6e-0000-4000-8000-000000000000')
    expect(config.ga4?.measurementId).toBe('G-ABC1234')
    expect(config.meta?.pixelId).toBe('1234567890')
    expect(config.googleAds?.conversions).toEqual({ form_submit: 'f1' })
    expect(config.tiktok).toBeUndefined()
    expect(config.consent).toMatchObject({
      marketing: true,
      policyHref: '/privacy',
      statistics: true,
      version: 'ga4,googleAds,meta',
    })
  })

  it('asks everyone again when TikTok matching is switched on', () => {
    vi.stubEnv('NOINDEX', 'false')
    const withTikTok = (matchContacts: boolean) =>
      getAnalyticsConfig(
        settings({
          analytics: { tiktok: { enabled: true, matchContacts, pixelId: 'CABC123456' } },
        } as never),
      )!
    expect(withTikTok(false).tiktok).toEqual({ matchContacts: false, pixelId: 'CABC123456' })
    expect(withTikTok(false).consent?.version).toBe('tiktok')
    expect(withTikTok(true).tiktok?.matchContacts).toBe(true)
    expect(withTikTok(true).consent?.version).toBe('tiktok-match')
  })

  it('offers both kinds of cookie for Tag Manager, whose tags can be either', () => {
    vi.stubEnv('NOINDEX', 'false')
    const config = getAnalyticsConfig(
      settings({ analytics: { gtm: { containerId: ' gtm-abc1234 ', enabled: true } } } as never),
    )!
    expect(config.gtm).toEqual({ containerId: 'GTM-ABC1234' })
    expect(config.consent).toMatchObject({ marketing: true, statistics: true, version: 'gtm' })
  })

  it('needs no banner for Umami alone', () => {
    vi.stubEnv('NOINDEX', 'false')
    const config = getAnalyticsConfig(
      settings({
        analytics: { umami: (everything as { analytics: { umami: object } }).analytics.umami },
      } as never),
    )!
    expect(config.umami).toBeDefined()
    expect(config.consent).toBeUndefined()
  })

  it('never loads the consent trackers with the banner switched off', () => {
    vi.stubEnv('NOINDEX', 'false')
    const config = getAnalyticsConfig(
      settings({
        ...(everything as object),
        cookieConsent: { banner: { enabled: false } },
      } as never),
    )!
    expect(config.ga4).toBeUndefined()
    expect(config.meta).toBeUndefined()
    expect(config.consent).toBeUndefined()
    expect(config.umami).toBeDefined()
  })

  it('runs nothing on staging unless asked to', () => {
    vi.stubEnv('NOINDEX', 'true')
    expect(getAnalyticsConfig(settings(everything))).toBeNull()
    const asked = settings({
      analytics: {
        ...(everything as { analytics: object }).analytics,
        staging: { runOnStaging: true },
      },
    } as never)
    expect(getAnalyticsConfig(asked)?.ga4).toBeDefined()
  })
})
