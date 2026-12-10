import type { Page, SiteSetting } from '@/payload-types'

import { isNoindex } from '../flags'

/** What the browser needs to load analytics and ask for consent: public IDs and wording only. */
export type AnalyticsConfig = {
  umami?: { websiteId: string; scriptUrl: string }
  ga4?: { measurementId: string }
  /** Conversion labels by event name (src/site.config.ts → analytics.events) */
  googleAds?: { conversionId: string; conversions: Record<string, string> }
  meta?: { pixelId: string }
  /** Google Tag Manager: loads once a visitor accepts either kind of cookie, with Consent Mode */
  gtm?: { containerId: string }
  /** `matchContacts`: hashed email and phone sent with form events (ttq.identify) */
  tiktok?: { pixelId: string; matchContacts: boolean }
  /** Set when a tracker needs consent: the banner's wording and which trackers it covers */
  consent?: {
    /** Changes when the trackers change, so everyone is asked again */
    version: string
    statistics: boolean
    marketing: boolean
    wording: {
      heading: string
      text: string
      accept: string
      reject: string
      choose: string
      save: string
      settings: string
      policy: string
      necessary: [string, string]
      statistics: [string, string]
      marketing: [string, string]
    }
    policyHref: string
  }
}

const id = (value: string | null | undefined) => value?.trim() || undefined

/**
 * Which analytics run, from Site settings → Analytics and Cookie consent. Nothing on staging
 * (NOINDEX=true) unless "Run analytics on staging too" is on. The trackers that need consent
 * are dropped when the cookie banner is switched off, so they can never load without it.
 */
export function getAnalyticsConfig(settings: SiteSetting): AnalyticsConfig | null {
  const a = settings.analytics
  if (isNoindex() && !a?.staging?.runOnStaging) return null

  const config: AnalyticsConfig = {}
  if (a?.umami?.enabled && id(a.umami.websiteId) && id(a.umami.scriptUrl)) {
    config.umami = { scriptUrl: id(a.umami.scriptUrl)!, websiteId: id(a.umami.websiteId)! }
  }

  const banner = settings.cookieConsent?.banner
  if (banner?.enabled !== false) {
    if (a?.ga4?.enabled && id(a.ga4.measurementId)) {
      config.ga4 = { measurementId: id(a.ga4.measurementId)! }
    }
    if (a?.googleAds?.enabled && id(a.googleAds.conversionId)) {
      config.googleAds = {
        conversionId: id(a.googleAds.conversionId)!,
        conversions: Object.fromEntries(
          (a.googleAds.conversions ?? []).flatMap((c) =>
            id(c.label) ? [[c.event, id(c.label)!]] : [],
          ),
        ),
      }
    }
    if (a?.gtm?.enabled && id(a.gtm.containerId)) {
      config.gtm = { containerId: id(a.gtm.containerId)!.toUpperCase() }
    }
    if (a?.metaPixel?.enabled && id(a.metaPixel.pixelId)) {
      config.meta = { pixelId: id(a.metaPixel.pixelId)! }
    }
    if (a?.tiktok?.enabled && id(a.tiktok.pixelId)) {
      config.tiktok = { matchContacts: !!a.tiktok.matchContacts, pixelId: id(a.tiktok.pixelId)! }
    }
  }

  // Tag Manager's tags can be of either kind, so it offers both
  const statistics = !!(config.ga4 || config.gtm)
  const marketing = !!(config.googleAds || config.meta || config.tiktok || config.gtm)
  if (statistics || marketing) {
    const c = settings.cookieConsent?.categories
    const policy = banner?.policyPage as Page | number | null | undefined
    config.consent = {
      marketing,
      policyHref: typeof policy === 'object' && policy?.slug ? `/${policy.slug}` : '/privacy',
      statistics,
      // Matching contacts is a new use of what a visitor agreed to, so it asks everyone again
      version: (['ga4', 'googleAds', 'gtm', 'meta', 'tiktok'] as const)
        .filter((k) => config[k])
        .map((k) => (k === 'tiktok' && config.tiktok?.matchContacts ? 'tiktok-match' : k))
        .join(','),
      wording: {
        accept: banner?.acceptLabel || 'Accept all',
        choose: banner?.chooseLabel || 'Choose',
        heading: banner?.heading || 'Cookies',
        marketing: [c?.marketingLabel || 'Marketing', c?.marketingText || ''],
        necessary: [c?.necessaryLabel || 'Necessary', c?.necessaryText || ''],
        reject: banner?.rejectLabel || 'Reject all',
        save: banner?.saveLabel || 'Save choices',
        policy: banner?.policyLabel || 'Privacy policy',
        settings: banner?.settingsLabel || 'Cookie settings',
        statistics: [c?.statisticsLabel || 'Statistics', c?.statisticsText || ''],
        text: banner?.text || '',
      },
    }
  }

  return Object.keys(config).length ? config : null
}
